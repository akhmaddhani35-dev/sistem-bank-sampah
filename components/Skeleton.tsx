"use client";

import React from "react";

export function StatCardSkeleton({ count = 4 }: { count?: number }) {
  const gridCols =
    count === 3
      ? "sm:grid-cols-3"
      : "sm:grid-cols-2 lg:grid-cols-4";

  return (
    <div className={`grid grid-cols-1 gap-4 ${gridCols}`}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]"
        >
          <div className="flex items-start justify-between">
            <div className="space-y-2.5 flex-1">
              <div className="h-3.5 w-28 animate-pulse rounded bg-[#ECEAE3]" />
              <div className="h-7 w-36 animate-pulse rounded-md bg-[#E6E3DA]" />
              <div className="h-3 w-24 animate-pulse rounded bg-[#F1EFE8]" />
            </div>
            <div className="h-10 w-10 animate-pulse rounded-xl bg-[#F1EFE8]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableRowsSkeleton({
  rows = 5,
  cols = 5,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div key={rowIdx} className="flex items-center gap-3">
          {Array.from({ length: cols }).map((__, colIdx) => (
            <div
              key={colIdx}
              className="h-8 flex-1 animate-pulse rounded-lg bg-[#F2F0E9]"
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between rounded-xl border border-[#EFECE4] bg-[#FAFAF7] p-3.5"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 animate-pulse rounded-xl bg-[#ECEAE3]" />
            <div className="space-y-2">
              <div className="h-3.5 w-32 animate-pulse rounded bg-[#ECEAE3]" />
              <div className="h-3 w-24 animate-pulse rounded bg-[#F2F0E9]" />
            </div>
          </div>
          <div className="h-5 w-20 animate-pulse rounded bg-[#ECEAE3]" />
        </div>
      ))}
    </div>
  );
}
