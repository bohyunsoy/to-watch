import { dayKey, defaults, monthKey, providers, type Movie, type State } from './model.ts'

const data = `76|Before Sunrise|1995|101|Romance,Drama|US,AT|Richard Linklater|/kf1Jb1c2JAOqjuzA3H4oDM263uB.jpg
666277|Past Lives|2023|106|Romance,Drama|US,KR|Celine Song|/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg
976893|Perfect Days|2023|124|Drama|JP,DE|Wim Wenders|/tD5njVBxiDBEPmBiPOSnmP6AmNt.jpg
194|Amélie|2001|122|Romance,Comedy|FR,DE|Jean-Pierre Jeunet|/nSxDa3M9aMvGVLoItzWTepQ5h5d.jpg
37165|The Truman Show|1998|103|Drama,Comedy|US|Peter Weir|/vuza0WqY239yBXOadKlGwJsZJFE.jpg
152601|Her|2013|126|Romance,Science Fiction|US|Spike Jonze|/eCOtqtfvn7mxGl6nfmq4b1exJRc.jpg
496243|기생충|2019|132|Thriller,Drama,Comedy|KR|봉준호|/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg
129|센과 치히로의 행방불명|2001|125|Animation,Fantasy,Family|JP|미야자키 하야오|/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg
157336|Interstellar|2014|169|Science Fiction,Adventure|US,GB|Christopher Nolan|/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg
244786|Whiplash|2014|107|Drama,Music|US|Damien Chazelle|/7fn624j5lj3xTme2SgiLCeuedmO.jpg
313369|La La Land|2016|128|Romance,Music|US|Damien Chazelle|/uDO8zWDhfWwoFdKS4fzkUJt0Rf0.jpg
329865|Arrival|2016|116|Science Fiction,Drama,Mystery|US|Denis Villeneuve|/x2FJsf1ElAgr63Y3PNPtJrcmpoe.jpg
120467|The Grand Budapest Hotel|2014|100|Comedy,Drama|US,DE|Wes Anderson|/eWdyYQreja6JGCzqHWXpWHDrrPo.jpg
103|Taxi Driver|1976|114|Crime,Drama|US|Martin Scorsese
238|The Godfather|1972|175|Crime,Drama|US|Francis Ford Coppola
680|Pulp Fiction|1994|154|Crime,Thriller|US|Quentin Tarantino
278|The Shawshank Redemption|1994|142|Drama,Crime|US|Frank Darabont
13|Forrest Gump|1994|142|Drama,Romance,Comedy|US|Robert Zemeckis
550|Fight Club|1999|139|Drama,Thriller|US|David Fincher
603|The Matrix|1999|136|Action,Science Fiction|US|The Wachowskis
155|The Dark Knight|2008|152|Action,Crime,Thriller|US,GB|Christopher Nolan
27205|Inception|2010|148|Action,Science Fiction,Adventure|US,GB|Christopher Nolan
77|Memento|2000|113|Mystery,Thriller|US|Christopher Nolan
807|Se7en|1995|127|Crime,Mystery,Thriller|US|David Fincher
210577|Gone Girl|2014|149|Mystery,Thriller|US|David Fincher
14160|Up|2009|96|Animation,Adventure,Family|US|Pete Docter
10681|WALL·E|2008|98|Animation,Science Fiction,Family|US|Andrew Stanton
862|Toy Story|1995|81|Animation,Comedy,Family|US|John Lasseter
354912|Coco|2017|105|Animation,Music,Family|US|Lee Unkrich
508442|Soul|2020|101|Animation,Music,Fantasy|US|Pete Docter
105|Back to the Future|1985|116|Adventure,Comedy,Science Fiction|US|Robert Zemeckis
78|Blade Runner|1982|117|Science Fiction,Thriller|US|Ridley Scott
335984|Blade Runner 2049|2017|164|Science Fiction,Drama|US|Denis Villeneuve
348|Alien|1979|117|Horror,Science Fiction|US,GB|Ridley Scott
419430|Get Out|2017|104|Horror,Thriller,Mystery|US|Jordan Peele
493922|Hereditary|2018|128|Horror,Drama,Mystery|US|Ari Aster
694|The Shining|1980|144|Horror,Thriller|US,GB|Stanley Kubrick
1585|It's a Wonderful Life|1946|130|Drama,Fantasy,Family|US|Frank Capra
289|Casablanca|1943|102|Drama,Romance,War|US|Michael Curtiz
389|12 Angry Men|1957|97|Drama|US|Sidney Lumet
567|Rear Window|1954|112|Mystery,Thriller|US|Alfred Hitchcock
426|Vertigo|1958|128|Mystery,Romance,Thriller|US|Alfred Hitchcock
346|Seven Samurai|1954|207|Action,Drama|JP|Akira Kurosawa
548|Rashomon|1950|88|Crime,Drama,Mystery|JP|Akira Kurosawa
133|8½|1963|139|Drama|IT,FR|Federico Fellini
147|The 400 Blows|1959|99|Drama|FR|François Truffaut
3782|올드보이|2003|120|Drama,Thriller,Mystery|KR|박찬욱
11423|살인의 추억|2003|132|Crime,Drama,Thriller|KR|봉준호
290098|아가씨|2016|145|Thriller,Drama,Romance|KR|박찬욱
705996|헤어질 결심|2022|139|Mystery,Romance,Thriller|KR|박찬욱
491584|버닝|2018|148|Drama,Mystery,Thriller|KR|이창동
522924|The Art of Self-Defense|2019|104|Comedy,Thriller|US|Riley Stearns
376867|Moonlight|2016|111|Drama|US|Barry Jenkins
414906|The Batman|2022|176|Action,Crime,Mystery|US|Matt Reeves
614934|Elvis|2022|159|Drama,Music,History|US,AU|Baz Luhrmann
515042|Free Solo|2018|100|Documentary,Adventure|US|Elizabeth Chai Vasarhelyi, Jimmy Chin
11324|Shutter Island|2010|138|Mystery,Thriller|US|Martin Scorsese
264644|Room|2015|118|Drama,Thriller|CA,IE|Lenny Abrahamson
258480|Carol|2015|118|Romance,Drama|GB,US|Todd Haynes
4348|Pride & Prejudice|2005|129|Romance,Drama|GB|Joe Wright
284|The Apartment|1960|125|Comedy,Drama,Romance|US|Billy Wilder
185|A Clockwork Orange|1971|137|Science Fiction,Crime|GB,US|Stanley Kubrick
37799|The Social Network|2010|120|Drama|US|David Fincher
24428|The Avengers|2012|143|Action,Adventure,Science Fiction|US|Joss Whedon
488|The African Queen|1952|105|Adventure,Romance,War|GB,US|John Huston
`
export const demoMovies: Movie[] = data
  .trim()
  .split('\n')
  .map((line, index) => {
    const [id, title, year, runtime, genres, countries, director, poster] = line.split('|')
    const featured = [
      ['WATCHA'],
      ['Netflix'],
      ['MUBI'],
      ['WATCHA'],
      ['Netflix'],
      ['WATCHA', 'MUBI'],
    ]
    return {
      id: Number(id),
      title,
      year: Number(year),
      runtime: Number(runtime),
      genres: genres.split(','),
      countries: countries.split(','),
      director,
      poster: poster ? `/posters/${id}.jpg` : undefined,
      providers: featured[index] ?? [
        providers[index % providers.length],
        providers[(index + 3) % providers.length],
      ],
      demo: true,
    }
  })
export function initialState(): State {
  const key = monthKey()
  return {
    pref: defaults,
    plans: {
      [key]: {
        key,
        goal: 6,
        bonusGoal: 6,
        movies: demoMovies.slice(0, 6),
        watched: {
          76: { date: dayKey(), provider: 'WATCHA' },
          666277: { date: dayKey(), provider: 'Netflix' },
        },
        demo: true,
      },
    },
    wish: [],
    feedback: {},
    started: false,
    sample: true,
  }
}
