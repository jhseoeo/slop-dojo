'use client'

import { useEffect, useLayoutEffect, useRef, type ComponentProps } from 'react'

// 지시나 조건을 한 줄 쓰는 칸. 글이 길면 접어서 다 보여 주지만 한 칸에 하나라서 줄바꿈은 넣지 않는다.
// 높이는 같은 글을 뒤에 깔아 둔 ::after(globals.css .answer-box)가 정한다. field-sizing을 모르는 브라우저에서도 되고,
// 숨겨 둔 단계(display:none)처럼 높이를 잴 수 없을 때도 맞는다.
export function AnswerBox({ value, onChange, placeholder, ...props }: Omit<ComponentProps<'textarea'>, 'value' | 'onChange' | 'rows' | 'ref'> & { value: string; onChange: (value: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)

  // Enter는 여기서 막는다. keydown에서 막으면 한글을 조합하던 Enter까지 막힌다. React의 onBeforeInput에는 inputType이 없다.
  useEffect(() => {
    const el = ref.current!
    const stop = (e: InputEvent) => {
      if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') e.preventDefault()
    }
    el.addEventListener('beforeinput', stop)
    return () => el.removeEventListener('beforeinput', stop)
  }, [])

  // 칸이 늘어난 만큼 화면 밖으로 나가면 따라간다.
  useLayoutEffect(() => {
    if (document.activeElement === ref.current) ref.current!.scrollIntoView({ block: 'nearest' })
  }, [value])

  return (
    <div className="answer-box" data-value={value || placeholder}>
      <textarea
        {...props}
        ref={ref}
        rows={1}
        value={value}
        placeholder={placeholder}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text/plain')
          if (!/[\r\n]/.test(text)) return
          e.preventDefault()
          // 값을 직접 바꾸면 실행 취소가 끊긴다. 사람이 친 것처럼 넣는다 (200자 제한도 브라우저가 지킨다).
          document.execCommand('insertText', false, text.replace(/\s*[\r\n]+\s*/g, ' '))
        }}
        onChange={(e) => {
          // 끌어다 놓거나 받아쓰기로 들어온 줄바꿈. 글자 수가 같아서 커서를 제자리에 둘 수 있다.
          const { value, selectionStart } = e.target
          if (value.includes('\n')) {
            e.target.value = value.replaceAll('\n', ' ')
            e.target.setSelectionRange(selectionStart, selectionStart)
          }
          onChange(e.target.value)
        }}
      />
    </div>
  )
}
