import React from 'react';
import type { ArticleBlock } from '../utils/articleParser';

interface ArticleBodyRendererProps {
  blocks?: ArticleBlock[];
  contentParagraphs?: string[];
}

export const ArticleBodyRenderer: React.FC<ArticleBodyRendererProps> = ({
  blocks,
  contentParagraphs,
}) => {
  if (!blocks || blocks.length === 0) {
    return (
      <div className="space-y-4 text-sm text-[#CBD5E1] font-serif leading-[1.85]">
        {contentParagraphs?.map((p, idx) => (
          <p key={idx} className="text-justify leading-loose">
            {p}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4 text-sm text-[#CBD5E1] font-serif leading-[1.85]">
      {blocks.map((b, idx) => {
        if (b.type === 'h2') {
          return (
            <h2
              key={idx}
              className="text-lg sm:text-xl font-bold text-[#F4EFEA] pt-4 pb-1.5 border-b border-[#1E3A5F]/40"
            >
              {b.text}
            </h2>
          );
        }
        if (b.type === 'h3') {
          return (
            <h3 key={idx} className="text-base font-bold text-[#D97706] pt-2">
              {b.text}
            </h3>
          );
        }
        if (b.type === 'table') {
          return (
            <div key={idx} className="overflow-x-auto my-3">
              <table className="w-full text-xs sm:text-sm border-collapse bg-[#14171A] border border-[#1E3A5F]/50 rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-[#1E232A] text-[#D97706]">
                    {b.headers.map((h, i) => (
                      <th key={i} className="px-3.5 py-2.5 text-left font-bold border-b border-[#1E3A5F]/40">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="border-b border-[#1E3A5F]/30 last:border-b-0">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-2.5 text-[#E2E8F0]">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (b.type === 'faq') {
          return (
            <div key={idx} className="space-y-2.5 my-2">
              {b.items.map((item, fIdx) => (
                <div
                  key={fIdx}
                  className="p-3.5 rounded-xl bg-[#14171A] border border-[#1E3A5F]/45 space-y-1"
                >
                  <div className="font-bold text-[#F4EFEA] text-xs sm:text-sm">
                    問：{item.question}
                  </div>
                  <div className="text-xs sm:text-sm text-[#CBD5E1]">
                    答：{item.answer}
                  </div>
                </div>
              ))}
            </div>
          );
        }
        return (
          <p key={idx} className="text-justify leading-loose">
            {b.text}
          </p>
        );
      })}
    </div>
  );
};
