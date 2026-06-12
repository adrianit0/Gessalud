import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// React Testing Library only auto-cleans when test globals are enabled;
// we keep globals off, so unmount explicitly between tests.
afterEach(cleanup);
