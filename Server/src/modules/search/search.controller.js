import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { searchService as defaultSearchService } from './search.service.js';

/**
 * Factory creating the Global Search HTTP controller.
 */
export function createSearchController(service = defaultSearchService) {
  return {
    search: asyncHandler(async (req, res) => {
      const data = await service.searchWorkspace(req.user.id, req.validated?.query ?? req.query);
      return ApiResponse.ok(res, data, 'Search results retrieved.');
    }),
  };
}

export const searchController = createSearchController();

export default searchController;
