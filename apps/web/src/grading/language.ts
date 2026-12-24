// 채점 지시문에서 언어마다 다른 말. 나머지 규칙은 언어와 상관없이 같다.
// 세 언어를 넣은 지시문은 실제 모델로 확인한 글이라 글자까지 그대로 두어야 한다 (test/grading-language.test.ts가 해시로 지킨다).
import { languageName, type LanguageId } from '../languages.ts'

export type GradingWords = {
  name: string
  // 조건 쓰기: 답이 적지 않아도 되는 "쓰는 방법"의 예, 무엇을 원하는지 없는 말의 예
  methods: string
  vague: string
  // 피드백에서 원어로 쓸 말과 쓰지 않을 표기
  terms: string
  never: string
  // 코드 안에서 일어나는 일을 가리키는 말 (common.ts INSIDE에 더한다)
  inside?: string
  // 정답이 "언제 시작하는가", "어느 순서로 담는가"인 문제에서만 더 보는 말. 다른 문제에서는 눈에 보이는 일이지만 여기서는 그 순서가 곧 정답이다.
  order?: { key: RegExp; words: RegExp }
}

const WORDS: Partial<Record<LanguageId, Omit<GradingWords, 'name'>>> = {
  go: {
    methods: 'a new slice, a copy',
    vague: 'be careful with slices',
    terms: 'map, slice, struct, nil, zero value, capacity',
    never: '맵, 슬라이스, 구조체, 영값, 제로값, 용량',
    // 끝나는 순서가 까닭인 문제(finish-order). "쪽 순서대로 안 나와요"를 뒤집으면 그대로 맞는 지시가 된다.
    order: {
      key: /먼저 (?:끝난|만든)|끝난 순서|맞힌 순서|`wells`의 순서|늦게 온/,
      words: /\S+ 순서|순서|차례|자리|칸(?=을|이|에|마다)|맞히자마자|맞히는 대로|바로 (?:\S+ ){0,2}(?:넣|담)|마다 채널|(?:함께|같이) 보내|이름도|만들기만|까지만|먼저|나중|늦게|늦은|앞(?:에|으로) (?:오|와|온|올|들어|놓|나와|나오)|뒤(?:에|로) (?:오|와|온|올|밀|놓)|뒤쪽|밀려|밀리|섞여|뒤섞|(?:1층|첫 쪽)부터|이름에|이름으로|이름과|이름 아래|짝|다른 우물|어느 우물|엉뚱한 (?:우물|이름)|누구/g,
    },
  },
  typescript: {
    methods: 'a new array, a copy',
    vague: 'be careful with objects',
    terms: 'undefined, null, Map, Promise, await, spread, union',
    never: '언디파인드, 널, 맵, 프로미스, 어웨이트, 스프레드, 전개 연산자, 유니온',
    inside:
      '참조|얕은|깊은|타입|런타임|실행할 때|기다리|기다려|동시에|단언|언디파인드|프로미스|어웨이트|스프레드|전개|\\b(?:undefined|nullish|typeof|types?|typed|runtime|cast\\w*|assert\\w*|references?|shallow\\w*|deep\\w*|clon\\w*|spread\\w*|mutat\\w*|promises?|await\\w*|concurren\\w*|pars(?:e|es|ed|ing)|validat\\w*)(?![a-z])',
  },
  python: {
    methods: 'a new list, a copy',
    vague: 'be careful with lists',
    terms: 'None, list, dict, set, tuple, dataclass, generator, iterator, coroutine, await',
    never: '리스트, 딕셔너리, 튜플, 데이터클래스, 제너레이터, 이터레이터, 코루틴, 어웨이트',
    inside:
      '참조|얕은|깊은|거짓|한 번 돌|한 번도 돌|한 번만 (?:돌|쓸|쓰|읽)|두 번 (?:돌|쓸|쓰)|다시 (?:돌|읽)|다 돌|돌지 않|꺼내|꺼낸|꺼낼|꺼냈|이미 비|소진|남은 (?:것|값)|list(?:로|에) (?:담|모)|넣은 (?:다음|뒤)|(?:받|적|구하|더하|세|돌)기 전|내주|내준|남게|이미 \\S+에서 나|기다리|기다려|동시에|기본값|(?:부를|호출할|만들|적을|안내할) 때마다|(?:읽을|켤|시작할|정의할|불러올) 때 (?:한 번|이미|정해|만들|계산|담|읽|돌|굳|값)|한 번(?:만)? (?:정해|정하|담|만들|계산|구하|실행|불리|불러|읽히)|미리 (?:정해|계산|만들|구해|읽|담)|굳어|굳은|굳는|고정(?:돼|되|된)|함수 (?:안|밖|바깥)|안에서 (?:만들|구하|구해|부르|불러|읽|꺼내|채우|채워)|지금 (?:구한|읽은)|(?:새로|다시) (?:구하|구해|꺼내|계산|읽|만들)|언제 (?:읽|구하|정하|정해|계산|만들|기준|도는)|값을 그대로 쓰|eq ?= ?False|[=!]==?|\\bis`?(?:로|를| not\\b)|내용(?:이|으로|만|을|까지) (?:같|똑같|비교|견주|견줘|찾|보(?!이|여)|봐)|비교(?=하|해|돼|되)|\\S+끼리(?:만)? 견|(?:하나|같은 \\S+|다른 \\S+|것)으?로 (?=보(?!이|여)|봐|본|여겨|쳐)|(?:앞|첫|처음)\\S*(?: \\S+){0,2} 찾|바로 그 ?(?:하나|칸|곳|것|아이|로봇)|번호(?:끼리|를 (?:두|넣)|로 (?:찾|빼|견|확인|가르|구분))|같은 번호가 (?:없|이미)|내용이 (?:모두|다|전부) 같아야|(?:빼고|빼지 않고?) (?:봐|보지|견|비교)|(?:를|을) 빼지 않|\\bcode(?:로|끼리|만|가 같)|(?:처음|켤 때) (?:가져온|읽은|들어온|받은) (?:값|\\d)|매번 (?:읽|구하|가져)|settings(?:에서|를)|처럼 읽|전해지지 않|제너레이터|이터레이터|코루틴|데이터클래스|어웨이트|\\b(?:imports?\\w*|defaults?|default_factory|evaluat\\w*|truth\\w*|falsy|none|references?|alias\\w*|shallow\\w*|deep\\w*|mutat\\w*|generators?|iterat\\w*|exhaust\\w*|consum\\w*|drain\\w*|yield\\w*|laz(?:y|ily)|coroutines?|await\\w*|concurren\\w*|identity|identical|equal\\w*|compar\\w*)(?![a-z])',
    order: {
      key: /await|gather|create_task/,
      words:
        /부르기만|부른다고|불러(?:도|서는)|에서야? 켜|순서|\d+분|뒤에|다음에야|나서야|기다(?:림|린|릴)|때까지|끝나야|시작|\S+는 동안|함께|같이|한꺼번에|동시에|차례|하나씩|한 \S+씩|이어서|겹(?:쳐|치|친)|합친|먼저|미리|맡기|맡겨|맡긴|\b(?:gather|create_task|taskgroup|tasks?|start\w*|together|one by one|in order|while)\b/gi,
    },
  },
}

// 없으면 던진다: 부르는 쪽은 모델을 부르지 않고 대체 채점으로 간다. 열린 언어에는 꼭 있어야 한다.
export function gradingWords(language: LanguageId): GradingWords {
  const w = WORDS[language]
  if (!w) throw new Error(`no grading words for ${language}`)
  return { name: languageName(language), ...w }
}
