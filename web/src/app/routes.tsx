import { createBrowserRouter } from "react-router";
import { Layout } from "./components/Layout";
import { Home } from "./components/Home";
import { Features } from "./components/Features";
import { About } from "./components/About";
import { Contact } from "./components/Contact";
import { Pricing } from "./components/Pricing";
import { Checkout } from "./components/Checkout";
import { Login } from "./components/Login";
import { Register } from "./components/Register";
import { Chat } from "./components/Chat";
import { Account } from "./components/Account";
import { TermsOfUse } from "./components/TermsOfUse";
import { PrivacyPolicy } from "./components/PrivacyPolicy";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: Home },
      { path: "recursos", Component: Features },
      { path: "sobre", Component: About },
      { path: "planos", Component: Pricing },
      { path: "checkout", Component: Checkout },
      { path: "contato", Component: Contact },
      { path: "login", Component: Login },
      { path: "registro", Component: Register },
      { path: "chat", Component: Chat },
      { path: "conta", Component: Account },
      { path: "termos", Component: TermsOfUse },
      { path: "privacidade", Component: PrivacyPolicy },
    ],
  },
]);
