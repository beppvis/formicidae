import React, { useState } from 'react';
import { ExternalLink, Globe, Link2, Loader2 } from 'lucide-react';
import type { AnyWidget, LinkWidget as LinkWidgetType } from '@formicidae/types';
import { api } from '../../lib/api';

interface LinkWidgetProps {
  widget: LinkWidgetType;
  onUpdate: (id: string, patch: Partial<AnyWidget>) => void;
}

export const LinkWidget: React.FC<LinkWidgetProps> = ({ widget, onUpdate }) => {
  const [inputUrl, setInputUrl] = useState(widget.url);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = inputUrl.trim();
    if (!raw) return;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;

    setLoading(true);
    try {
      const og = await api.og.fetch(normalized);
      onUpdate(widget.id, {
        url: og.url,
        title: og.title,
        description: og.description,
        thumbnail: og.thumbnail,
        favicon: og.favicon,
      });
    } catch {
      const hostname = (() => {
        try {
          return new URL(normalized).hostname;
        } catch {
          return normalized;
        }
      })();
      onUpdate(widget.id, {
        url: normalized,
        title: hostname,
        description: '',
        thumbnail: '',
        favicon: `https://www.google.com/s2/favicons?domain=${hostname}&sz=32`,
      });
    } finally {
      setLoading(false);
    }
  };

  if (!widget.url) {
    return (
      <form
        onSubmit={handleSubmit}
        className="w-full h-full min-h-[100px] p-3.5 flex flex-col justify-center gap-2"
      >
        <div className="flex items-center gap-2 border border-gray-200 rounded-[5px] px-2.5 py-1.5 bg-gray-50 focus-within:border-[#1a73e8] focus-within:bg-white">
          <Link2 className="w-4 h-4 text-gray-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            placeholder="Paste URL and press Enter…"
            className="w-full text-[13px] bg-transparent outline-none text-[#111827]"
          />
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />}
        </div>
      </form>
    );
  }

  const hostname = (() => {
    try {
      return new URL(widget.url).hostname;
    } catch {
      return widget.url;
    }
  })();

  return (
    <div className="w-full h-full flex flex-col overflow-hidden rounded-[5px]">
      {widget.thumbnail && (
        <div className="w-full h-[130px] bg-gray-100 overflow-hidden">
          <img
            src={widget.thumbnail}
            alt={widget.title}
            className="w-full h-full object-cover pointer-events-none"
          />
        </div>
      )}
      <div className="p-3 flex flex-col gap-1.5 flex-1">
        <a
          href={widget.url}
          target="_blank"
          rel="noopener noreferrer"
          data-no-drag="true"
          className="text-[14px] font-semibold text-[#111827] hover:text-[#1a73e8] line-clamp-2 flex items-start justify-between gap-1.5"
        >
          <span>{widget.title || hostname}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5 text-gray-400" />
        </a>
        {widget.description && (
          <p className="text-[12px] text-[#6b7280] line-clamp-2">{widget.description}</p>
        )}
        <div className="mt-auto pt-1 flex items-center gap-1.5 text-[11px] text-[#9ca3af]">
          {widget.favicon ? (
            <img src={widget.favicon} alt="" className="w-3.5 h-3.5 rounded-sm" />
          ) : (
            <Globe className="w-3.5 h-3.5" />
          )}
          <span className="truncate">{hostname}</span>
        </div>
      </div>
    </div>
  );
};
