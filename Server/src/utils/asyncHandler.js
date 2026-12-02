/**
 * Wraps an asynchronous Express route handler or middleware so rejected promises
 * are consistently forwarded to Express centralized error handling.
 *
 * Although Express v5 catches returned promise rejections natively, using
 * asyncHandler ensures explicit uniformity across controllers and middleware.
 *
 * @param {Function} handler
 * @returns {import('express').RequestHandler}
 */
export function asyncHandler(handler) {
  return function wrappedAsyncHandler(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export default asyncHandler;
