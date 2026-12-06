function renderMarkdown(text: string) {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    const parts: (string | JSX.Element)[] = [];
    let remaining = line;
    let key = 0;

    while (remaining.length > 0) {
      const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
      if (boldMatch && boldMatch.index !== undefined) {
        if (boldMatch.index > 0) {
          parts.push(remaining.slice(0, boldMatch.index));
        }
        parts.push(
          <strong key={`b-${i}-${key++}`} className="font-semibold">
            {boldMatch[1]}
          </strong>
        );
        remaining = remaining.slice(boldMatch.index + boldMatch[0].length);
      } else {
        parts.push(remaining);
        break;
      }
    }

    return (
      <span key={`line-${i}`}>
        {parts}
        {i < lines.length - 1 && "\n"}
      </span>
    );
  });
}

export function MarkdownText({
  children,
  className = "",
}: {
  children: string;
  className?: string;
}) {
  return (
    <div className={`whitespace-pre-wrap ${className}`}>
      {renderMarkdown(children)}
    </div>
  );
}
