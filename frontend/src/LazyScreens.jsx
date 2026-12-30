import { lazy } from "react";

export const CustomerPortal = lazy(() => import("./CustomerPortal"));
export const ManagementLogin = lazy(() => import("./ManagementLogin"));
export const ManagementWorkspace = lazy(() => import("./ManagementWorkspace"));
export const CustomerHub = lazy(() => import("./customer-hub/CustomerHub"));
