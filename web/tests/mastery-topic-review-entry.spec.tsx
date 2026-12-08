import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import MasteryTopicPage from '@/app/(workspace)/learning/mastery/[pathId]/page'
import { initI18n } from '@/i18n/init'

initI18n('en')
let next = { action: 'review', knowledge_point_name: 'Quadratics', session_id: '' }
const topic = {
  path_id: 'algebra',
  name: 'Algebra',
  metadata: { goal: 'Algebra' },
  sources: [],

  map: { counts: { total: 1, mastered: 1 }, modules: [] },
  session_count: 1,
  reviews: [],
}
vi.mock('next/navigation', () => ({
  useParams: () => ({ pathId: 'algebra' }),
  useRouter: () => ({}),
  usePathname: () => '/learning/mastery/algebra',
}))
vi.mock('@/lib/learning-api', async original => ({
  ...(await original<typeof import('@/lib/learning-api')>()),
  fetchMasteryTopic: async () => ({ ...topic, next }),
  fetchMasteryTopicSessions: async () => [{ session_id: 'old-outline', mode: 'outline' }],
  fetchMasteryReviewStrategies: async () => ({ strategies: [] }),
}))
vi.mock('@/hooks/useMasteryPathActivity', () => ({
  useMasteryPathActivity: () => ({ revision: 1 }),
}))
vi.mock('@/components/layout/instance-crumbs', () => ({ MasteryPathCrumb: () => null }))
vi.mock('@/components/space/learning/SessionCamp', () => ({ SessionCamp: () => null }))

describe('the topic review action', () => {
  it('opens the dedicated Review Hub when the most recent conversation designed the outline', async () => {
    render(<MasteryTopicPage />)
    expect(await screen.findByRole('link', { name: 'Start this review' })).toHaveAttribute(
      'href',
      '/learning/mastery/algebra/review'
    )
  })

  it('resumes a pending question in its original conversation', async () => {
    const original = next
    try {
      next = { action: 'answer_pending', knowledge_point_name: 'Quadratics', session_id: 'quiz' }
      render(<MasteryTopicPage />)
      expect(
        await screen.findByRole('link', { name: 'Answer in the original session' })
      ).toHaveAttribute('href', '/learning/mastery/algebra/sessions/quiz')
    } finally {
      next = original
    }
  })

})
