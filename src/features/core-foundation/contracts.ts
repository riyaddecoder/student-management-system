export type Role = 'ADMIN' | 'STAFF' | 'STUDENT';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  mustChangePassword: boolean;
}

export interface UserProvisioningContract {
  provisionUserWithInvite(input: {
    email: string;
    name: string;
    role: Role;
    sendEmail: boolean;
  }): Promise<{ userId: string; setupUrl: string; emailed: boolean }>;

  issueTemporaryPassword(
    userId: string,
    options: { sendEmail: boolean }
  ): Promise<{ tempPassword: string; emailed: boolean }>;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export type MailProviderKind = 'console' | 'smtp' | 'resend';

export interface MailSendResult {
  messageId: string;
  provider: MailProviderKind;
}

export interface MailProvider {
  send(message: MailMessage): Promise<MailSendResult>;
}

export interface UploadPolicy {
  folder: string;
  maxBytes: number;
  allowedMimeTypes: readonly string[];
}

export interface StoredFileMeta {
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  provider: 'local' | 's3';
}

export type StorageDownloadResult =
  | { kind: 'stream'; stream: ReadableStream<Uint8Array>; contentType?: string }
  | { kind: 'redirect'; signedUrl: string };

export interface StorageProvider {
  upload(file: File, policy: UploadPolicy): Promise<StoredFileMeta>;
  getDownload(storageKey: string): Promise<StorageDownloadResult>;
  remove(storageKey: string): Promise<void>;
}
