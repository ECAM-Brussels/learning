// The server of the shopping list exercise, which students import as `api` from `./api`.
// Its source runs in the student's page and types `api` in the editor: it imports nothing.

export type Rayon = 'epicerie' | 'frais'
export type Article = { id: number; titre: string; rayon: Rayon }

export const createApi = () => {
  const articles: Article[] = [
    { id: 1, titre: 'Pâtes', rayon: 'epicerie' },
    { id: 2, titre: 'Riz', rayon: 'epicerie' },
    { id: 3, titre: 'Lentilles', rayon: 'epicerie' },
    { id: 4, titre: 'Yaourts', rayon: 'frais' },
  ]
  return {
    /** Les articles d'un rayon. */
    listerArticles: (rayon: Rayon): Article[] =>
      articles.filter((article) => article.rayon === rayon),
    /** Ajoute un article à la liste, et le renvoie avec son identifiant. */
    ajouterArticle: (article: Omit<Article, 'id'>): Article => {
      const saved = { id: articles.length + 1, ...article }
      articles.push(saved)
      return saved
    },
  }
}
