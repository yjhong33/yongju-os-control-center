import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function SearchLink() {
  return (
    <Button asChild variant="ghost" size="icon" className="text-slate-400 hover:text-cyan-300" aria-label="검색">
      <Link href="/search">
        <Search className="h-4 w-4" />
      </Link>
    </Button>
  );
}
