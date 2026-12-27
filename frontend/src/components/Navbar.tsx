import { Link, NavLink, useLocation } from "react-router-dom";
import {
  HomeIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
} from "lucide-react";
import ThemeSelector from "./ThemeSelector.tsx";
import { useProductStore } from "../store/useProductStore.ts";

function Navbar() {
  const { pathname } = useLocation();
  const isHomepage = pathname === "/";
  const productCount = useProductStore((state) => state.products.length);

  return (
    <header className="sticky top-0 z-50 border-b border-base-content/10 bg-base-100/80 backdrop-blur-lg">
      <div className="mx-auto max-w-7xl">
        <div className="navbar min-h-16 justify-between gap-2 px-4">
          {/* LOGO */}
          <div className="shrink-0">
            <Link
              to="/"
              className="flex items-center gap-2 rounded-lg py-1 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              <ShoppingCartIcon
                className="size-8 shrink-0 text-primary sm:size-9"
                aria-hidden="true"
              />
              <span
                translate="no"
                className="bg-linear-to-r from-primary to-secondary bg-clip-text font-mono text-xl font-semibold tracking-widest text-transparent sm:text-2xl"
              >
                POSGRESTORE
              </span>
            </Link>
          </div>

          {/* PRIMARY NAVIGATION & ACTIONS */}
          <div className="flex items-center gap-2 sm:gap-3">
            <nav aria-label="Primary" className="flex items-center">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    isActive
                      ? "border-primary/30 bg-primary/15 font-semibold text-primary"
                      : "border-transparent text-base-content/80 hover:bg-base-200 hover:text-base-content"
                  }`
                }
              >
                <HomeIcon className="size-4 shrink-0" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Store</span>
              </NavLink>
            </nav>

            <ThemeSelector />

            {isHomepage ? (
              <div
                className="indicator p-2"
                role="status"
                aria-live="polite"
                aria-label={`${productCount} products in inventory`}
              >
                <ShoppingBagIcon className="size-5" aria-hidden="true" />
                <span
                  className="badge badge-xs badge-primary indicator-item tabular-nums"
                  aria-hidden="true"
                >
                  {productCount}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
