const KEYWORDS = ['‘왜’', '’왜‘', '별표', '세모', '동그라미'];
const KEYWORD_PATTERN = /(‘왜’|’왜‘|별표|세모|동그라미)/g;

/** 체크리스트 문장 속 핵심 키워드 강조 */
export default function HighlightedText({ text }) {
  return text.split(KEYWORD_PATTERN).map((part, i) =>
    KEYWORDS.includes(part) ? (
      <span key={i} className="kw">
        {part}
      </span>
    ) : (
      part
    )
  );
}
