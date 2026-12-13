import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

// 지문·해설 Markdown. 서버와 클라이언트 양쪽에서 쓴다 (훅 없음). 원시 HTML은 그리지 않는다 (react-markdown 기본).
// 코드 조각은 자동 번역에서 뺀다.
export function Markdown({ source }: { source: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code: ({ node: _node, ...props }) => <code translate="no" {...props} />,
          pre: ({ node: _node, ...props }) => <pre translate="no" {...props} />,
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}
