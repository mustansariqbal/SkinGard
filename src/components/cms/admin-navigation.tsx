import { useState } from "react";
import { Link, linkOptions } from "@tanstack/react-router";
import {
  ChevronDown,
  Files,
  Images,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  Store,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PAGE_KEYS, PAGES, type PageKey } from "@/lib/cms/model";
import { cn } from "@/lib/utils";

export type AdminSearch =
  | { section: "pages"; page: PageKey }
  | {
      section: "dashboard" | "media" | "settings" | "catalogue" | "users" | "partners";
      page?: undefined;
    };

export function parseAdminSearch(search: Record<string, unknown>): AdminSearch {
  switch (search["section"]) {
    case "pages": {
      const page = PAGE_KEYS.find((key) => key === search["page"]) ?? "/";
      return { section: "pages", page };
    }
    case "media":
    case "settings":
    case "catalogue":
    case "users":
    case "partners":
      return { section: search["section"] };
    default:
      return { section: "dashboard" };
  }
}

const itemStyle =
  "flex min-h-10 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-4 [&_svg]:shrink-0";
const currentStyle = "bg-secondary font-medium text-foreground";

export function AdminNavigation({ view, onChoose }: { view: AdminSearch; onChoose?: () => void }) {
  const [pagesMenu, setPagesMenu] = useState({ section: view.section, open: true });
  const pagesOpen = pagesMenu.section !== view.section || pagesMenu.open;

  const item = (label: string, destination: AdminSearch, icon?: React.ReactNode) => {
    const active = view.section === destination.section && view.page === destination.page;
    return (
      <Link
        {...linkOptions({ to: "/admin", search: destination })}
        aria-current={active ? "page" : undefined}
        className={cn(itemStyle, active && currentStyle)}
        onClick={onChoose}
      >
        {icon}
        <span>{label}</span>
      </Link>
    );
  };

  return (
    <nav aria-label="CMS navigation">
      <ul className="space-y-1">
        <li>{item("Dashboard", { section: "dashboard" }, <LayoutDashboard aria-hidden />)}</li>
        <li>
          <button
            type="button"
            aria-expanded={pagesOpen}
            className={itemStyle}
            onClick={() => setPagesMenu({ section: view.section, open: !pagesOpen })}
          >
            <Files aria-hidden />
            <span>Pages</span>
            <ChevronDown
              aria-hidden
              className={cn("ml-auto transition-transform", !pagesOpen && "-rotate-90")}
            />
          </button>
          {pagesOpen && (
            <ul className="ml-5 space-y-1 border-l pl-2">
              {PAGE_KEYS.map((page) => (
                <li key={page}>{item(PAGES[page].label, { section: "pages", page })}</li>
              ))}
            </ul>
          )}
        </li>
        <li>{item("Media library", { section: "media" }, <Images aria-hidden />)}</li>
        <li>{item("Ingredient catalogue", { section: "catalogue" }, <Package aria-hidden />)}</li>
        <li>{item("Users", { section: "users" }, <Users aria-hidden />)}</li>
        <li>{item("Partner inventory", { section: "partners" }, <Store aria-hidden />)}</li>
        <li>{item("Master settings", { section: "settings" }, <Settings aria-hidden />)}</li>
      </ul>
    </nav>
  );
}

export function AdminNavigationDrawer({ view }: { view: AdminSearch }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open CMS menu">
          <Menu aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-[min(20rem,90vw)] overflow-y-auto p-4"
        aria-describedby={undefined}
      >
        <SheetTitle className="mb-4 pr-8 font-serif">SkinGrad CMS</SheetTitle>
        <AdminNavigation view={view} onChoose={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
