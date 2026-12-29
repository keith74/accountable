import { createBrowserRouter, Outlet, ScrollRestoration } from "react-router";
import { RouterProvider } from "react-router/dom";
import { Menu } from "./components/Menu";
import { Messages } from "./components/ui/messages";
import { Contact } from "./pages/Contact";
import { Contacts } from "./pages/Contacts";
import { Dashboard } from "./pages/Dashboard";
import { Deal } from "./pages/Deal";
import { Deals } from "./pages/Deals";
import { NotFound } from "./pages/NotFound";
import { Organization } from "./pages/Organization";
import { Organizations } from "./pages/Organizations";
import { Pipeline } from "./pages/Pipeline";

function Layout() {
  return (
    <>
      <div className="grid min-h-screen grid-cols-[108px_minmax(0,1fr)]">
        <Menu />
        <main className="min-w-0 px-[26px] pt-5 pb-8">
          <Outlet />
        </main>
      </div>
      <Messages />
      <ScrollRestoration />
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: "organizations", element: <Organizations /> },
      { path: "organizations/:id", element: <Organization /> },
      { path: "contacts", element: <Contacts /> },
      { path: "contacts/:id", element: <Contact /> },
      { path: "deals", element: <Deals /> },
      { path: "deals/:id", element: <Deal /> },
      { path: "pipeline", element: <Pipeline /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
