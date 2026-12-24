// 통과 못 한 답의 피드백이 정답을 알려 주는지 본다 (common.ts withoutAnswer).
// 코드 안의 일을 가리키는 말이 있으면 알려 준 것으로 보되, 사용자가 보는 결과를 말하는 자리에 있으면 봐준다.
// 요청이나 코드에 이미 나온 말이라는 것만으로는 봐주지 않는다. "같은 배열이라 빠른 순서로 나와요"는 요청에 있는 말만으로도 원인을 알려 준다.
import type { LanguageId } from '../languages.ts'
import { gradingWords } from './language.ts'

// 코드 안에서 일어나는 일을 가리키는 말. 언어마다 더할 말은 language.ts의 inside에 있다.
const INSIDE =
  /즉[,\s]|배열|복사|공유|같이 쓰|나눠 쓰|가리키|가리켜|포인터|주소|감싸|감싼|덮어|덮이|남지 않|필드|키가|키를|정렬|새로 만들|표준|관용구|관례|원본|어디에 담|빈 (?:목록|배열|값|결과)|맵|슬라이스|구조체|영값|제로값|용량|초기화|\b(?:map|slice|struct|nil|null|zero|capacity|append|array|cop(?:y|ies|ied)|shar(?:e|es|ed|ing)|alias\w*|point(?:er|s)|wrap\w*|unwrap\w*|overwr\w+|fields?|keys?|sort\w*|standard library|initiali[sz]\w*)(?![a-z])/gi

const insideOf = new Map<LanguageId, RegExp>()
function inside(language: LanguageId): RegExp {
  const more = gradingWords(language).inside
  if (!more) return INSIDE
  const known = insideOf.get(language) ?? new RegExp(`${INSIDE.source}|${more}`, INSIDE.flags)
  insideOf.set(language, known)
  return known
}

// 사용자가 보는 것을 말하는 글. 이런 말이 없으면 봐주지 않는다.
const RESULT =
  /여전히|그대로 ?(?:예요|이에요|나|남|보|바뀌|찍|적혀|있|겹|울)|(?:나와|나온|나가|나간|보여|보인|찍혀|찍힌|찍히|겹쳐|겹친|울려|울린|바뀌어|바뀐|남아|남는|받아|받게|받는|생겨|생긴|사라|이겨|비어|비워|지워|들어가|올 수|덮어써져|돌아와|아직 없|봤어|맞아요|않아요|기다려|기다리게|기다리는).{0,14}$/
// 까닭이나 고칠 방향을 말하는 글. 하나라도 있으면 봐주지 않는다.
const REASON =
  /지금은| 줘|된다|돼요|둬도|바꿔도 되|직접|즉[,\s]|원인|이유|문제|때문|방향|방법|방식|빠졌|빠져 있|세요|야 (?:해|돼|하|되)|면 돼|\d번 줄|같은 (?:배열|목록|값|에러|결과를|결과가|신호|map|slice|list|dict|object)|같은 \S+만 |라서 |이라 |하나라 |\b(?:because|causes?|problem|reason|should|instead|same|since)\b/i
// "왜 그런지와 무엇을 바꿔야 하는지가 아직 없어요"는 무엇이 빠졌는지만 말한다.
const STOCK = /왜 (?:그런지|이상한지|문제인지|문제가 되는지)|무엇이 왜 문제인지|무엇이 문제인지|무엇을 (?:어떻게 )?바꿔야 하는지/g

// 학습자가 다른 꼴로 먼저 꺼낸 말: 코드로 `slices.Clone`이라고 적었으면 "복사해도"는 알려 준 것이 아니다.
const SAME_IDEA: [word: RegExp, said: RegExp][] = [
  [/복사|cop(?:y|ies|ied)|clon/i, /복사|clone|copy|\[\.\.\.|\{ ?\.\.\./i],
  [/정렬|sort/i, /정렬|sort/i],
  [/기다|await/i, /기다|await/i],
  [/^키|key/i, /키|key/i],
  [/타입|type/i, /타입|type|\bas \w/i],
  [/^list(?:로|에) /, /\blist\(/],
  [/^(?:함수 (?:안|밖|바깥)|안에서)/, /함수|안에서|안으로|밖으로/],
  [/^(?:기본값|default)/i, /기본값|default|\w: [\w |]+ = \S/i],
  [/^(?:비교|내용|is|[=!]=|compar|equal)/i, /비교|견주|견줘|내용|[=!]=|\bis\b/i],
  [/^generators?$/i, /generator|\(\S+ for \w+ in /i],
]

const VALUE = '["\'`]?<?(?:nil|null|undefined|none|true|false|빈 (?:값|배열|목록))>?["\'`]?'
const SEEN_AS =
  '(?:나와|나오|나가|나갈|나간|보이|보여|찍|남아|남는|남을|받아|받는|들어가|저장|주문서|넘어|채워|사라|바뀌|지워)'
// "빈 배열이 아니라 undefined로 나와요", "결과가 여전히 null이에요": 값이 결과로 나온다
const COMES_OUT = [
  new RegExp(`(${VALUE})(?:(?:이|가)? (?:아니라|대신) (${VALUE}))?(?:으?로|이|가|을|를) (?:여전히 |그대로 )?${SEEN_AS}`, 'gi'),
  new RegExp(`(?:값은|결과는) (?:여전히 |그대로 )?(${VALUE})()(?:이에요|예요)`, 'gi'),
]
// "null을 보내도": 요청이 말한 값을 넣어 본다
const SENT = new RegExp(`(${VALUE})(?:을|를|로) (?:보내|보냈|넘기|비우|오면)`, 'gi')
// "Boolean()으로 감싸도", "RoomChange 타입을 짚은": 학습자가 적은 이름을 되풀이한다
const ECHO = [/([\w.]+)(?:\([^)]*\))?`?(?:으로|로) 감싸/g, /([\w.]+)`?(?:이?라는)? (?:타입|필드)(?=[을를] 짚)/g]
// 사람이 겪는 일: "두 사람이 동시에 누르면", "소리가 동시에 나와", "로그에 남지 않아요", "서버 주소", "손님이 역에서 기다려요"
const EVERYDAY =
  /(?:손님|사람|아이)(?:이|은|는|도) (?:\S+ ){0,3}\S*(?:에서|앞에) (?:\S+ ){0,2}기다(?:려|리게|리는)|동시에 (?:버튼을 )?(?:누르|누를|누른|눌러|두 번|뽑|신청|나오|나와|읽혀|읽히|겹|부르|불러)|로그(?:에|가)[^.]*남지 않|(?:서버|메일|사람의) 주소/g

const plain = (v: string) => v.replace(/[`<>"']/g, '').toLowerCase()

type Answer = { learner: string; key: string[]; language: LanguageId; request?: string | undefined }

// 순서가 정답인 문제에서 학습자가 다른 꼴로 먼저 꺼낸 말: "첫 쪽부터 하나씩"이라고 적었으면 "쪽 순서대로 나와요"는 알려 준 것이 아니다.
// 무엇의 순서인지("맞힌 순서", "players 순서")는 적은 그대로여야 한다. 순서가 맞다는 말뿐이면 무엇이 틀렸는지 알 수 없어서, 하나씩 해서 느리다는 말이 있을 때만 봐준다.
const SAME_ORDER: [word: RegExp, said: RegExp, text: RegExp][] = [
  [/^(?!맞힌|끝난|만든|먼저|[\w`]).*(?:순서|차례|부터)$/, /순서대로|차례|부터/, /하나씩|한 \S+씩|오래/],
  [/^맡/, /맡기|맡겨|맡긴|맡아/, /./],
]

const TOGETHER = /함께|같이|한꺼번에|동시에|동안/
// 정답이 일을 언제 시작하는가인 문제에서 그 순서를 말하는지 본다 (language.ts order). 결과를 말하는 자리여도 봐주지 않는다.
// 함께 시작해야 하는 문제에서 학습자가 먼저 "같이 돌려"라고 적었으면 함께 돈다는 말은 알려 준 것이 아니다. 요청에 있는 시간도 그렇다.
function tellsOrder(text: string, a: Answer): boolean {
  const { order } = gradingWords(a.language)
  if (!order || !a.key.some((k) => order.key.test(k))) return false
  const said = a.learner.toLowerCase()
  const together = TOGETHER.test(said) && a.key.some((k) => TOGETHER.test(k))
  const known = (w: string) => said.includes(w.toLowerCase()) || (together && TOGETHER.test(w)) || (/^\d/.test(w) && a.request?.includes(w)) || SAME_ORDER.some(([word, idea, also]) => word.test(w) && idea.test(said) && also.test(text))
  return (text.match(order.words) ?? []).some((w) => !known(w))
}

const noTicks = (s: string) => s.replaceAll('`', '')

// request: 학습자가 본 요청. 없으면 봐주지 않는다: 조건 쓰기에서는 어떤 때 무엇이 나와야 하는지가 곧 답이라 결과를 말해도 알려 준 것이다.
// 화면에서는 백틱이 코드 글꼴로 바뀌어 글자로는 없는 것과 같다. "`키`가"처럼 낱말을 갈라 규칙을 지나가지 않게 백틱을 뺀 글도 본다.
export function tellsAnswer(text: string, a: Answer): boolean {
  return tells(text, a) || (text.includes('`') && tells(noTicks(text), { ...a, learner: noTicks(a.learner) }))
}

function tells(text: string, a: Answer): boolean {
  const said = a.learner.toLowerCase()
  const known = (w: string) => said.includes(w.trim().toLowerCase())
  const words = (t: string) => (t.match(inside(a.language)) ?? []).filter((w) => !known(w))
  // 정답 키의 백틱 안의 코드도 답으로 본다.
  const code = a.key.flatMap((k) => [...k.matchAll(/`([^`]+)`/g)].map((m) => m[1]!)).filter((c) => c.length > 1 && !known(c))
  const codes = (t: string) => code.filter((c) => t.includes(c))
  if (tellsOrder(text, a)) return true
  if (words(text).length + codes(text).length === 0) return false
  if (a.request === undefined || REASON.test(text.replace(STOCK, ' ')) || !RESULT.test(text)) return true

  const request = a.request
  const seen = request.toLowerCase()
  // 고치는 데 쓸 값이면 결과를 말하는 자리에 있어도 답이다. "지금은" 뒤는 증상이라 뺀다. 요청에 있는 값은 이미 본 것이다.
  const fix = a.key.map((k) => k.split('지금은')[0]!).join('\n').toLowerCase()
  const fine = (v: string | undefined) => !v || seen.includes(plain(v)) || (!fix.includes(plain(v)) && !/빈 (?:배열|목록)/.test(v))
  let rest = text.replace(EVERYDAY, ' ').replace(SENT, (m, v: string) => (seen.includes(plain(v)) ? ' ' : m))
  for (const re of COMES_OUT) rest = rest.replace(re, (m, v: string, w?: string) => (fine(v) && fine(w) ? ' ' : m))
  for (const re of ECHO) rest = rest.replace(re, (m, name: string) => (known(name) ? ' ' : m))
  // 키의 코드 가운데 요청에 나온 데이터 이름은 결과를 말할 때 쓸 수 있다. 부르는 함수는 안 된다.
  const isInside = (c: string) => c.match(inside(a.language)) !== null
  return (
    words(rest).some((w) => !SAME_IDEA.some(([word, idea]) => word.test(w) && idea.test(a.learner))) ||
    codes(rest).some((c) => c.includes('(') || isInside(c) || !request.includes(c))
  )
}
