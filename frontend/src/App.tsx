import { Suspense, lazy, useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";

import Navbar from "./components/Navbar.tsx";
import HomePage from "./pages/HomePage.tsx";
import { isDarkTheme } from "./constants/themes.ts";
import { useThemeStore } from "./store/useThemeStore.ts";

const ProductPage = lazy(() => import("./pages/ProductPage.tsx"));

function App() {
  const theme = useThemeStore((state) => state.theme);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.colorScheme = isDarkTheme(theme)
      ? "dark"
      : "light";
  }, [theme]);

  return (
    <div
      className="min-h-screen bg-base-200 transition-colors duration-300 motion-reduce:transition-none"
      data-theme={theme}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-100 btn btn-primary btn-sm shadow-lg"
      >
        Skip to main content
      </a>

      <Navbar />

      <main id="main-content">
        <Suspense
          fallback={
            <div
              className="flex min-h-[60vh] items-center justify-center"
              role="status"
              aria-label="Loading page…"
            >
              <span
                className="loading loading-spinner loading-lg text-primary"
                aria-hidden="true"
              />
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/product/:id" element={<ProductPage />} />
            <Route path="/products" element={<Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>

      <Toaster position="top-center" />
    </div>
  );
}

export default App;
