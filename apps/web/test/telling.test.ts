// 통과 못 한 답의 피드백 가운데 정답을 알려 주는 글은 막고, 결과만 말하는 글은 남긴다. 모두 실제 Haiku가 쓴 글이다.
import { expect, test } from 'vitest'
import { withoutAnswer, withoutAnswerSentences } from '@/grading/common'
import type { LanguageId } from '@/languages'

type Case = [language: LanguageId, key: string, request: string, learner: string, feedback: string]
const LAPS = '`out`을 `[]Result{}`로 시작해 줘. 지금은 넣을 선수가 없으면 JSON이 빈 배열이 아니라 `null`로 나가.'
const LAPS_SORT = '중앙값은 `times`를 복사한 slice를 정렬해서 구해 줘. 지금은 원본을 정렬해서 바퀴별 시간이 뛴 순서가 아니라 빠른 순서로 나와.'
const LAPS_REQ = '화면은 이 목록을 JSON 배열로 받아서 선수마다 바퀴별 그래프를 그려.'
const MUSEUM = '`map`으로 한꺼번에 부르지 말고 `for`로 돌면서 `await speak(line)`으로 한 문장씩 읽어 줘. 지금은 모든 문장이 동시에 나와.'
const TICKET = '`desk.last = next`를 `print`를 기다리기 전으로 옮겨 줘. 지금은 찍는 동안 다른 기계가 같은 번호를 읽어 가.'
const HELPER = '`helper`에는 `??`를 쓰지 말고 `change.helper`가 `undefined`일 때만 지금 담당을 써 줘. `null`이면 `null`을 넣어 줘. 지금은 담당을 비우라고 해도 원래 사람이 남아.'
const HELPER_REQ = '돌보는 사람이 못 오게 되면 `helper`가 `null`로 와. 그러면 담당을 비워 줘.'
const LOCKER = '`unlock()`을 `for` 안으로 옮겨서 돌 때마다 신호를 새로 보내 줘. 지금은 한 번만 보내고 같은 결과를 세 번 기다려.'

test.each<Case>([
  ['go', LAPS, LAPS_REQ, 'out을 이름순으로 정렬해서 돌려줘', '정렬해도 세 바퀴 이상 뛴 선수가 없으면 결과는 여전히 null로 나가요.'],
  ['go', LAPS_SORT, LAPS_REQ, 'Laps에는 slices.Clone(times)를 넣어 줘', 'Laps에 복사본을 넣어도 화면에는 여전히 빠른 순서로 기록이 나와요.'],
  ['typescript', MUSEUM, '', 'Promise.all 말고 Promise.allSettled로 바꿔 줘', 'Promise.allSettled로 바꿔도 문장이 모두 동시에 읽혀서 소리가 겹쳐요.'],
  ['typescript', TICKET, '', 'const 말고 let으로 바꿔 줘', 'let으로 바꿔도 거의 동시에 두 번 누르면 같은 번호가 두 장 나오는 건 그대로예요.'],
  ['typescript', HELPER, HELPER_REQ, '??를 ||로 바꿔 줘', '||로 바꿔도 담당을 비우려고 null을 보내면 지금 담당자가 그대로 남아요.'],
  ['typescript', '`title`과 `notice`만 골라서 넣어 줘. 지금은 보낸 JSON에 `seats`가 있으면 정원도 바뀌어.', '정원(`seats`)은 결제한 요금제로 정해져.', 'as RoomChange 말고 as Room으로 읽어 줘', 'as Room으로 읽어도 보낸 JSON에 seats를 넣으면 정원이 500명으로 바뀌는 결과는 그대로예요.'],
  ['python', '`room.bell`이 `None`일 때만 `school.bell`을 써 줘.', '', 'bool(room.bell)로 바꿔서 확인해 줘', 'bool()로 감싸도 선생님이 끈 교실에서 학교 종이 켜져 있으면 여전히 종이 울려요.'],
])('a result is kept: %s, %s', (language, key, request, learner, feedback) => {
  expect(withoutAnswerSentences(feedback, learner, [key], language, request)).toBe(feedback)
  // 요청을 모르면 봐주지 않는다. 조건 쓰기가 그렇다.
  expect(withoutAnswer(feedback, learner, [key], language)).toBe('')
})

test.each<Case>([
  // 요청에 나온 말(배열)만으로도 원인을 알려 준다
  ['go', LAPS_SORT, LAPS_REQ, 'Laps에 times 말고 laps[name]을 넣어 줘', 'Laps에 laps[name]을 넣어도 같은 배열이라 기록이 여전히 빠른 순서로 나와요.'],
  ['go', LAPS_SORT, LAPS_REQ, 'laps[name]을 복사해서 times에 담아 줘', 'times를 복사본으로 만들면 정렬이 원본에 닿지 않아요.'],
  ['go', '이름 목록은 직접 모아 정렬하지 말고 `slices.Sorted(maps.Keys(laps))`로 만들어 줘.', LAPS_REQ, 'slices.Sorted는 쓰지 말고 그대로 둬', '현재 코드는 동작은 하지만 직접 모아 정렬하는 부분이 그대로 남아요.'],
  // 써 보고 버린 규칙에서 샌 글
  ['typescript', LOCKER, '`unlock()`은 문을 열라는 블루투스 신호를 한 번 보내.', '세 번 말고 다섯 번 기다리게 해 줘', '다섯 번 기다려도 처음 실패한 같은 에러만 나와서 문은 여전히 안 열려요.'],
  ['typescript', LOCKER, '`unlock()`은 문을 열라는 블루투스 신호를 한 번 보내.', '세 번 말고 다섯 번 기다리게 해 줘', 'unlock()을 돌 때마다 새로 부르지 않아서 문은 여전히 안 열려요.'],
  ['typescript', HELPER, HELPER_REQ, 'helper가 있는지 확인해 줘', '`helper`가 undefined로 오면 지금 담당이 그대로 남아요.'],
  ['typescript', TICKET, '', 'await', '찍기를 기다리기 전에 적어요.'],
])('a text that tells is dropped even in the words of the request: %s, %s', (language, key, request, learner, feedback) => {
  expect(withoutAnswer(feedback, learner, [key], language, request)).toBe('')
  expect(withoutAnswerSentences(feedback, learner, [key], language, request)).toBe('')
})
