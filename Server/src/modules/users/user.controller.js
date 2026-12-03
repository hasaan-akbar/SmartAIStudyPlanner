import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiError } from '../../utils/ApiError.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { userService as defaultUserService } from './user.service.js';
import { MAX_AVATAR_SIZE_BYTES } from './user.validation.js';

/**
 * Bounded, zero-dependency multipart/form-data extractor for single-field `avatar` uploads.
 * Enforces a hard upper bound slightly above 2 MB (for multipart headers) so oversized uploads
 * are rejected immediately with 413 PAYLOAD_TOO_LARGE before buffering excessive memory.
 */
async function parseMultipartAvatar(req) {
  const contentType = String(req.headers['content-type'] || '');
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType);
  if (!boundaryMatch) {
    throw ApiError.badRequest(
      'Malformed multipart/form-data request: missing boundary.',
      { avatar: 'Malformed upload request.' },
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const hardLimitBytes = MAX_AVATAR_SIZE_BYTES + 64 * 1024;
  const chunks = [];
  let totalBytes = 0;

  await new Promise((resolve, reject) => {
    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > hardLimitBytes) {
        req.pause();
        reject(
          new ApiError(
            HTTP_STATUS.PAYLOAD_TOO_LARGE,
            'Image file must be 2 MB or smaller.',
            { code: ERROR_CODES.PAYLOAD_TOO_LARGE }
          )
        );
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', resolve);
    req.on('error', reject);
  });

  const bodyBuffer = Buffer.concat(chunks);
  const delimiter = Buffer.from(`--${boundary}`);
  const headerSeparator = Buffer.from('\r\n\r\n');

  let pos = bodyBuffer.indexOf(delimiter);
  while (pos !== -1) {
    const partStart = pos + delimiter.length;
    if (bodyBuffer.subarray(partStart, partStart + 2).toString('ascii') === '--') {
      break;
    }

    const nextBoundary = bodyBuffer.indexOf(delimiter, partStart);
    if (nextBoundary === -1) break;

    const part = bodyBuffer.subarray(partStart + 2, nextBoundary - 2);
    const sepIndex = part.indexOf(headerSeparator);
    if (sepIndex !== -1) {
      const headersText = part.subarray(0, sepIndex).toString('utf8');
      const content = part.subarray(sepIndex + headerSeparator.length);
      if (/name="avatar"/i.test(headersText)) {
        const typeMatch = /content-type:\s*([^\r\n;]+)/i.exec(headersText);
        const mimeType = typeMatch ? typeMatch[1].trim().toLowerCase() : '';
        return { buffer: content, mimeType };
      }
    }

    pos = nextBoundary;
  }

  throw ApiError.badRequest(
    'Please include an image file in the "avatar" form field.',
    { avatar: 'Avatar file field is missing.' },
    ERROR_CODES.VALIDATION_ERROR
  );
}

/**
 * Factory creating the HTTP controller for Student Profile, Academic Preferences,
 * Connected Services, and Data Privacy (injectable service for isolated tests).
 */
export function createUserController({ service = defaultUserService } = {}) {
  return {
    getMe: asyncHandler(async (req, res) => {
      const data = await service.getCurrentUser(req.user.id);
      return ApiResponse.ok(res, data, 'User profile retrieved.');
    }),

    getProfile: asyncHandler(async (req, res) => {
      const data = await service.getProfile(req.user.id);
      return ApiResponse.ok(res, data, 'Profile settings retrieved.');
    }),

    updateProfile: asyncHandler(async (req, res) => {
      const data = await service.updateProfile(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.ok(res, data, 'Profile settings updated.');
    }),

    getPreferences: asyncHandler(async (req, res) => {
      const data = await service.getPreferences(req.user.id);
      return ApiResponse.ok(res, data, 'Schedule preferences retrieved.');
    }),

    updatePreferences: asyncHandler(async (req, res) => {
      const data = await service.updatePreferences(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.ok(res, data, 'Schedule preferences updated.');
    }),

    uploadAvatar: asyncHandler(async (req, res) => {
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      let avatarInput = null;

      if (req.file && Buffer.isBuffer(req.file.buffer)) {
        avatarInput = {
          buffer: req.file.buffer,
          mimeType: req.file.mimetype || req.file.mimeType,
        };
      } else if (contentType.includes('multipart/form-data')) {
        avatarInput = await parseMultipartAvatar(req);
      } else if (req.body && typeof req.body === 'object' && typeof req.body.avatar_url === 'string') {
        avatarInput = { avatarUrl: req.body.avatar_url };
      }

      const data = await service.uploadAvatar(req.user.id, avatarInput);
      return ApiResponse.ok(res, data, 'Avatar uploaded successfully.');
    }),

    deleteAvatar: asyncHandler(async (req, res) => {
      await service.deleteAvatar(req.user.id);
      return ApiResponse.noContent(res);
    }),

    // --- Connected Services ---

    listIntegrations: asyncHandler(async (req, res) => {
      const data = await service.listIntegrations(req.user.id);
      return ApiResponse.ok(res, data, 'Connected services retrieved.');
    }),

    connectIntegration: asyncHandler(async (req, res) => {
      const provider = req.validated?.params?.provider ?? req.params.provider;
      const data = await service.connectIntegration(req.user.id, provider);
      return ApiResponse.ok(res, data, 'Service connected successfully.');
    }),

    disconnectIntegration: asyncHandler(async (req, res) => {
      const provider = req.validated?.params?.provider ?? req.params.provider;
      await service.disconnectIntegration(req.user.id, provider);
      return ApiResponse.noContent(res);
    }),

    // --- Data Privacy ---

    getPrivacyStatus: asyncHandler(async (req, res) => {
      const data = await service.getPrivacyStatus(req.user.id);
      return ApiResponse.ok(res, data, 'Data privacy status retrieved.');
    }),

    requestDataExport: asyncHandler(async (req, res) => {
      const payload = req.validated?.body ?? req.body ?? {};
      const data = await service.requestDataExport(req.user.id, payload);
      return ApiResponse.accepted(res, data, 'Data export request queued.');
    }),

    updatePrivacyConsents: asyncHandler(async (req, res) => {
      const payload = req.validated?.body ?? req.body;
      const data = await service.updatePrivacyConsents(req.user.id, payload);
      return ApiResponse.ok(res, data, 'Privacy preferences updated.');
    }),

    requestAccountDeletion: asyncHandler(async (req, res) => {
      const payload = req.validated?.body ?? req.body;
      const data = await service.requestAccountDeletion(req.user.id, payload);
      return ApiResponse.accepted(res, data, 'Account deletion request submitted.');
    }),
  };
}

export const userController = createUserController();

export default userController;
