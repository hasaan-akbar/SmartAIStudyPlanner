import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Express v5 catch-all 404 handler (replaces Express 4 `app.all('*')` wildcard).
 * Returns `ENDPOINT_NOT_AVAILABLE` aligned with Client/src/services/api/errorNormalizer.js.
 */
export function notFound(req, _res, next) {
  next(
    new ApiError(
      HTTP_STATUS.NOT_FOUND,
      `Route '${req.method} ${req.originalUrl}' was not found on this server.`,
      {
        code: ERROR_CODES.ENDPOINT_NOT_AVAILABLE,
        details: {
          method: req.method,
          path: req.originalUrl,
        },
      }
    )
  );
}

export default notFound;
