package com.servoryxmobile

import android.Manifest
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.net.Uri
import android.os.Handler
import android.os.Looper
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.io.File
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.concurrent.thread
import kotlin.math.abs

class VoiceNotePackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(VoiceNoteModule(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

private const val RATE = 16000
private const val LIMIT = 120 * RATE * 2

// The worker owns AudioRecord and the file. Only return a URI once the WAV
// header is finalized. Never expose a caller-supplied path for deletion.
private class Recording(val file: File, private val mic: AudioRecord) {
  @Volatile var running = true
  @Volatile var bytes = 0
  @Volatile var level = 0.0
  @Volatile var failed = false
  private val worker = thread(name = "Servoryx voice") {
    try {
      RandomAccessFile(file, "rw").use { output ->
        output.seek(44)
        val samples = ShortArray(800)
        val data = ByteBuffer.allocate(samples.size * 2).order(ByteOrder.LITTLE_ENDIAN)
        while (running && bytes < LIMIT) {
          val n = mic.read(samples, 0, minOf(samples.size, (LIMIT - bytes) / 2))
          check(n > 0)
          var peak = 0
          data.clear()
          for (i in 0 until n) {
            data.putShort(samples[i])
            peak = maxOf(peak, abs(samples[i].toInt()))
          }
          level = peak / 32768.0
          output.write(data.array(), 0, n * 2)
          bytes += n * 2
        }
        val header = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
          .put("RIFF".toByteArray()).putInt(bytes + 36).put("WAVEfmt ".toByteArray())
          .putInt(16).putShort(1).putShort(1).putInt(RATE).putInt(RATE * 2)
          .putShort(2).putShort(16).put("data".toByteArray()).putInt(bytes)
        output.seek(0)
        output.write(header.array())
      }
    } catch (_: Exception) {
      failed = true
    } finally {
      mic.release()
      running = false
    }
  }

  fun finish(): Boolean {
    running = false
    worker.join(1500)
    return !worker.isAlive && !failed && bytes >= RATE
  }
}

class VoiceNoteModule(private val context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context), LifecycleEventListener {
  override fun getName() = "ServoryxVoice"
  private val main = Handler(Looper.getMainLooper())
  private var capture: Recording? = null
  private val directory = File(context.cacheDir, "chat-voice").apply { mkdirs() }
  private var player: MediaPlayer? = null
  private var preparing: Promise? = null

  init {
    directory.listFiles()?.forEach { it.delete() }
    context.addLifecycleEventListener(this)
  }

  @Synchronized @ReactMethod
  fun start(promise: Promise) {
    if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED ||
        context.lifecycleState != com.facebook.react.common.LifecycleState.RESUMED || capture != null) {
      promise.reject("MIC_UNAVAILABLE", "Microphone unavailable")
      return
    }
    var source: AudioRecord? = null
    var file: File? = null
    try {
      val size = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
      check(size > 0)
      file = File.createTempFile("note-", ".wav", directory)
      source = AudioRecord(MediaRecorder.AudioSource.MIC, RATE, AudioFormat.CHANNEL_IN_MONO,
        AudioFormat.ENCODING_PCM_16BIT, maxOf(8192, 2 * size))
      source.startRecording()
      check(source.recordingState == AudioRecord.RECORDSTATE_RECORDING)
      capture = Recording(file, source)
      promise.resolve(null)
    } catch (_: Exception) {
      source?.release()
      file?.delete()
      promise.reject("MIC_UNAVAILABLE", "Could not record")
    }
  }

  @Synchronized @ReactMethod
  fun meter(promise: Promise) {
    val current = capture
    if (current == null || current.failed) {
      promise.reject("INTERRUPTED", "Recording interrupted")
      return
    }
    promise.resolve(Arguments.createMap().apply {
      putInt("ms", current.bytes / 32)
      putDouble("level", current.level)
    })
  }

  @Synchronized @ReactMethod
  fun finish(promise: Promise) {
    val current = capture
    capture = null
    if (current == null || !current.finish()) {
      current?.file?.delete()
      promise.reject("SHORT", "Record at least half a second")
      return
    }
    promise.resolve(Uri.fromFile(current.file).toString())
  }

  @Synchronized @ReactMethod
  fun cancel() {
    capture?.let { it.finish(); it.file.delete() }
    capture = null
  }

  @ReactMethod
  fun discard(uri: String) {
    val file = File(Uri.parse(uri).path ?: return)
    if (file.parentFile == directory && file.name.startsWith("note-")) file.delete()
  }

  private fun releasePlayer() {
    player?.release()
    player = null
    preparing?.reject("CANCELLED", "Playback stopped")
    preparing = null
  }

  @ReactMethod
  fun play(url: String, promise: Promise) {
    main.post {
      releasePlayer()
      preparing = promise
      try {
        val uri = Uri.parse(url)
        check(uri.scheme == "https" && uri.host == "api.cloudinary.com" && uri.path?.endsWith("/raw/download") == true)
        val audio = MediaPlayer()
        player = audio
        audio.setOnPreparedListener {
          if (player === it) {
            try {
              it.start()
              preparing?.resolve(null)
              preparing = null
            } catch (_: Exception) { releasePlayer() }
          }
        }
        audio.setOnCompletionListener { if (player === it) releasePlayer() }
        audio.setOnErrorListener { p, _, _ ->
          if (player === p) releasePlayer()
          true
        }
        audio.setDataSource(url)
        audio.prepareAsync()
      } catch (_: Exception) { releasePlayer() }
    }
  }

  @ReactMethod
  fun position(promise: Promise) {
    main.post {
      promise.resolve(try { player?.currentPosition ?: -1 } catch (_: Exception) { -1 })
    }
  }

  @ReactMethod fun stop() { main.post { releasePlayer() } }
  override fun onHostPause() { stop(); cancel() }
  override fun onHostResume() {}
  override fun onHostDestroy() { stop(); cancel() }
  override fun invalidate() {
    context.removeLifecycleEventListener(this)
    stop()
    cancel()
    super.invalidate()
  }
}
