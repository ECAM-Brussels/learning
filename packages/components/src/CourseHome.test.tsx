import { render, screen } from '@solidjs/testing-library'
import { expect, test } from 'bun:test'
import { CourseHome, Fact, Facts } from './CourseHome'

test("a course's home page opens with its name, picture and links, before its sections", () => {
  const { container } = render(() => (
    <CourseHome
      code="PH1M"
      title="Physique"
      banner="/banner.jpg"
      intro="Décrire le mouvement."
      links={<a href="/PH1M/01">Commencer</a>}
    >
      <Facts>
        <Fact title="Évaluation">Examen écrit</Fact>
      </Facts>
    </CourseHome>
  ))
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Physique')
  expect(container.querySelector('img')).toHaveAttribute('src', '/banner.jpg')
  expect(screen.getByRole('link', { name: 'Commencer' })).toHaveAttribute('href', '/PH1M/01')
  expect(container.textContent).toBe(
    'PH1MPhysiqueDécrire le mouvement.CommencerÉvaluationExamen écrit',
  )
})
