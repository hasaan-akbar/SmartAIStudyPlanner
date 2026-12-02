import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService.js';
import { emitCalendarInvalidate } from '../../exams/services/examsService.js';
import { emitSessionsInvalidate } from '../../sessions/services/sessionsService.js';
import { emitPlannerInvalidate } from '../../tasks/services/tasksService.js';
import {
  normalizeRecommendationDetail,
  serializeRecommendationDecision,
} from '../validations/recommendationUtils.js';

export const AI_RECOMMENDATIONS_INVALIDATE_EVENT = 'sasp:ai-recommendations-invalidate';

export function emitRecommendationsInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AI_RECOMMENDATIONS_INVALIDATE_EVENT));
  }
}

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Secure Backend AI Recommendation API client (SRS §10.2 & §12.2):
 * - GET  /api/v1/ai/recommendations/:id
 * - POST /api/v1/ai/recommendations/:id/decision
 * Never embeds AI provider keys or fabricates recommendation explanations client-side.
 */
export const recommendationsService = {
  async fetchRecommendationById(recommendationId, { signal } = {}) {
    try {
      const response = await httpClient.get(
        `/ai/recommendations/${encodeURIComponent(recommendationId)}`,
        { signal }
      );
      return normalizeRecommendationDetail(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Recommendation request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'recommendations');
    }
  },

  async submitDecision(recommendationId, { decision, adjustments, note }) {
    try {
      const body = serializeRecommendationDecision({ decision, adjustments, note });
      const response = await httpClient.post(
        `/ai/recommendations/${encodeURIComponent(recommendationId)}/decision`,
        body
      );
      const updated = normalizeRecommendationDetail(response.data);
      emitRecommendationsInvalidate();
      if (decision === 'accepted') {
        emitPlannerInvalidate();
        emitCalendarInvalidate();
        emitSessionsInvalidate();
        emitDashboardInvalidate();
      }
      return updated;
    } catch (error) {
      throw normalizeApiError(error, 'recommendations');
    }
  },
};
