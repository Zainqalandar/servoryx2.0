import {
  errorCodes,
  isErrorWithCode,
  pick,
  types,
} from '@react-native-documents/picker';
import { launchImageLibrary } from 'react-native-image-picker';
import type { SelectedFile } from './mediaApi';

export async function selectPhoto(): Promise<SelectedFile | undefined> {
  const result = await launchImageLibrary({
    mediaType: 'photo',
    selectionLimit: 1,
    includeBase64: false,
    includeExtra: false,
    assetRepresentationMode: 'compatible',
    maxWidth: 2560,
    maxHeight: 2560,
    quality: 0.9,
  });
  if (result.didCancel) return undefined;
  const file = result.assets?.[0];
  if (result.errorCode || !file?.uri || !file.type)
    throw new Error('PICK_FAILED');
  return {
    uri: file.uri,
    type: file.type,
    name: file.fileName ?? 'Photo',
    size: file.fileSize,
  };
}

export async function selectPdf(): Promise<SelectedFile | undefined> {
  try {
    const [file] = await pick({
      type: [types.pdf],
      mode: 'import',
      allowMultiSelection: false,
    });
    if (
      !file.hasRequestedType ||
      (file.type && file.type !== 'application/pdf')
    )
      throw new Error('PICK_FAILED');
    return {
      uri: file.uri,
      name: file.name ?? 'Document.pdf',
      type: 'application/pdf',
      size: file.size ?? undefined,
    };
  } catch (error) {
    if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED)
      return undefined;
    throw error;
  }
}
