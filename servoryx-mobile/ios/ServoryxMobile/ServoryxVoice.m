#import <AVFoundation/AVFoundation.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTInvalidating.h>
#import <UIKit/UIKit.h>

@interface ServoryxVoice : NSObject <RCTBridgeModule, RCTInvalidating, AVAudioPlayerDelegate, AVAudioRecorderDelegate>
@end

@implementation ServoryxVoice {
  NSURL *_directory;
  AVAudioRecorder *_recorder;
  AVAudioPlayer *_player;
  NSURLSessionDataTask *_task;
  RCTPromiseRejectBlock _pending;
  BOOL _atLimit;
}

RCT_EXPORT_MODULE()

+ (BOOL)requiresMainQueueSetup { return YES; }
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }

- (instancetype)init {
  if ((self = [super init])) {
    _directory = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:@"chat-voice"]
                            isDirectory:YES];
    NSFileManager *files = NSFileManager.defaultManager;
    [files createDirectoryAtURL:_directory withIntermediateDirectories:YES attributes:nil error:nil];
    for (NSURL *note in [files contentsOfDirectoryAtURL:_directory includingPropertiesForKeys:nil options:0 error:nil]) {
      [files removeItemAtURL:note error:nil];
    }
    NSNotificationCenter *notifications = NSNotificationCenter.defaultCenter;
    [notifications addObserver:self selector:@selector(interrupt:) name:UIApplicationDidEnterBackgroundNotification object:nil];
    [notifications addObserver:self selector:@selector(interrupt:) name:AVAudioSessionInterruptionNotification object:nil];
  }
  return self;
}

- (void)deactivate {
  [AVAudioSession.sharedInstance setActive:NO
    withOptions:AVAudioSessionSetActiveOptionNotifyOthersOnDeactivation error:nil];
}

RCT_EXPORT_METHOD(requestPermission:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  [AVAudioSession.sharedInstance requestRecordPermission:^(BOOL allowed) { resolve(@(allowed)); }];
}

RCT_EXPORT_METHOD(start:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  AVAudioSession *session = AVAudioSession.sharedInstance;
  if (_recorder || UIApplication.sharedApplication.applicationState == UIApplicationStateBackground ||
      session.recordPermission != AVAudioSessionRecordPermissionGranted) {
    reject(@"MIC_UNAVAILABLE", @"Microphone unavailable", nil);
    return;
  }
  [self stop];
  NSURL *file = [_directory URLByAppendingPathComponent:
    [NSString stringWithFormat:@"note-%@.wav", NSUUID.UUID.UUIDString]];
  NSDictionary *settings = @{
    AVFormatIDKey: @(kAudioFormatLinearPCM), AVSampleRateKey: @16000, AVNumberOfChannelsKey: @1,
    AVLinearPCMBitDepthKey: @16, AVLinearPCMIsFloatKey: @NO, AVLinearPCMIsBigEndianKey: @NO
  };
  _atLimit = NO;
  if ([session setCategory:AVAudioSessionCategoryRecord error:nil] && [session setActive:YES error:nil]) {
    _recorder = [[AVAudioRecorder alloc] initWithURL:file settings:settings error:nil];
    _recorder.meteringEnabled = YES;
    _recorder.delegate = self;
    if ([_recorder recordForDuration:120]) {
      resolve(nil);
      return;
    }
  }
  [self cancel];
  [self deactivate];
  reject(@"MIC_UNAVAILABLE", @"Could not record", nil);
}

- (void)audioRecorderDidFinishRecording:(AVAudioRecorder *)recorder successfully:(BOOL)flag {
  if (recorder != _recorder) return;
  if (!flag) { [self cancel]; return; }
  _atLimit = YES;
  [self deactivate];
}

RCT_EXPORT_METHOD(meter:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  if (!_recorder) {
    reject(@"INTERRUPTED", @"Recording interrupted", nil);
    return;
  }
  [_recorder updateMeters];
  resolve(@{@"ms": @(_atLimit ? 120000 : (int)(_recorder.currentTime * 1000)),
            @"level": @(pow(10, [_recorder peakPowerForChannel:0] / 20))});
}

RCT_EXPORT_METHOD(finish:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  if (!_recorder || (!_atLimit && _recorder.currentTime < 0.5)) {
    [self cancel];
    reject(@"SHORT", @"Record at least half a second", nil);
    return;
  }
  NSURL *file = _recorder.url;
  _recorder.delegate = nil;
  [_recorder stop];
  _recorder = nil;
  [self deactivate];
  resolve(file.absoluteString);
}

RCT_EXPORT_METHOD(discard:(NSString *)uri) {
  NSURL *file = [NSURL URLWithString:uri].URLByStandardizingPath;
  if (file.isFileURL && [file.lastPathComponent hasPrefix:@"note-"] &&
      [file.URLByDeletingLastPathComponent.path isEqualToString:_directory.path]) {
    [NSFileManager.defaultManager removeItemAtURL:file error:nil];
  }
}

RCT_EXPORT_METHOD(cancel) {
  if (!_recorder) return;
  _recorder.delegate = nil;
  [_recorder stop];
  [_recorder deleteRecording];
  _recorder = nil;
  [self deactivate];
}

RCT_EXPORT_METHOD(stop) {
  [_task cancel];
  _task = nil;
  if (_pending) _pending(@"STOPPED", @"Playback stopped", nil);
  _pending = nil;
  if (_player) {
    [_player stop];
    _player = nil;
    [self deactivate];
  }
}

RCT_EXPORT_METHOD(play:(NSString *)url resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  [self stop];
  NSURL *source = [NSURL URLWithString:url];
  if (_recorder || ![source.scheme isEqualToString:@"https"] || ![source.host isEqualToString:@"api.cloudinary.com"] ||
      ![source.path hasSuffix:@"/raw/download"]) {
    reject(@"UNAVAILABLE", @"Recording unavailable", nil);
    return;
  }
  _pending = reject;
  NSURLSessionConfiguration *config = NSURLSessionConfiguration.ephemeralSessionConfiguration;
  config.timeoutIntervalForResource = 45;
  NSURLSession *session = [NSURLSession sessionWithConfiguration:config];
  _task = [session dataTaskWithURL:source completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
    dispatch_async(dispatch_get_main_queue(), ^{
      if (self->_pending != reject) return;
      self->_task = nil;
      self->_pending = nil;
      AVAudioSession *audio = AVAudioSession.sharedInstance;
      if (!error && [(NSHTTPURLResponse *)response statusCode] == 200 && data.length <= 4194304 &&
          [audio setCategory:AVAudioSessionCategoryPlayback error:nil] && [audio setActive:YES error:nil]) {
        self->_player = [[AVAudioPlayer alloc] initWithData:data error:nil];
        self->_player.delegate = self;
        if ([self->_player play]) {
          resolve(nil);
          return;
        }
      }
      self->_player = nil;
      [self deactivate];
      reject(@"UNAVAILABLE", @"Recording unavailable", nil);
    });
  }];
  [_task resume];
  [session finishTasksAndInvalidate];
}

- (void)audioPlayerDidFinishPlaying:(AVAudioPlayer *)player successfully:(BOOL)flag {
  if (player == _player) [self stop];
}

RCT_EXPORT_METHOD(position:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  resolve(@(_player.playing ? (int)(_player.currentTime * 1000) : -1));
}

- (void)interrupt:(NSNotification *)note {
  if ([note.name isEqualToString:AVAudioSessionInterruptionNotification] &&
      [note.userInfo[AVAudioSessionInterruptionTypeKey] unsignedIntegerValue] == AVAudioSessionInterruptionTypeEnded) return;
  dispatch_async(dispatch_get_main_queue(), ^{ [self stop]; [self cancel]; });
}

- (void)invalidate {
  [NSNotificationCenter.defaultCenter removeObserver:self];
  [self interrupt:nil];
}
@end
