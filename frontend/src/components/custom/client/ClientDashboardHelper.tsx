import React from "react";
import { Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function StatMiniCard({
  label,
  value,
  subValue,
}: {
  label: string;
  value: string;
  isCurrency?: boolean;
  subValue?: string;
}) {
  return (
    <div className="bg-white px-4 py-2.5 rounded-xl border border-[#EAEFEA] shadow-sm flex flex-col min-w-[120px]">
      <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
        {label}
      </span>
      <span className="text-sm font-bold text-[#313c34]">{value}</span>
      {subValue && <span className="text-[9px] text-gray-500 mt-0.5">{subValue}</span>}
    </div>
  );
}

export function InfoCard({
  title,
  icon,
  children,
  onAdd,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onAdd?: () => void;
}) {
  return (
    <Card className="border border-[#EAEFEA] shadow-sm bg-white overflow-hidden flex flex-col rounded-xl">
      <CardHeader className="flex flex-row items-center justify-between border-b border-[#EAEFEA] py-3 px-4 shrink-0">
        <div className="flex items-center gap-2">
          {icon}
          <CardTitle className="text-[10px] font-bold text-[#526157] uppercase tracking-wide">
            {title}
          </CardTitle>
        </div>
        {onAdd && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onAdd}
            className="h-6 w-6 p-0 rounded-full hover:bg-gray-100 text-[#4a5a4a]"
          >
            <Plus className="h-3 w-3" />
          </Button>
        )}
      </CardHeader>
      <CardContent className="pb-4 px-4 flex-1">{children}</CardContent>
    </Card>
  );
}

export function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter">
        {label}
      </span>
      <span className="text-gray-700 font-medium break-words leading-tight">
        {value}
      </span>
    </div>
  );
}
