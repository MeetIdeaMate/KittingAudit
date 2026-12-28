import { ConfigProvider } from "antd";
import React, { useEffect } from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Login } from "../pages";
import LayoutComponent from "../pages/main/layout";
import { User } from "../pages/main/User";
import CSLUpload from "../pages/main/CSLUpload";
import SOBUpload from "../pages/main/SOBUpload";
import KabanUpload from "../pages/main/KabanUpload";
import { AuditScreen } from "../pages/main/Audit";
import { ReportScreen } from "../pages/main/reports";
import AuditDashboard from "../pages/main/Dashboard/auditDashBoard";
import Invoice from "../pages/main/Invoice";
import { MasterData } from "../pages/main/masterData";
import PartsVerification from "../pages/main/monitorScreen";
import TvLogin from "../pages/tvLogin";

export const RouterNavigation = () => {

    const authenticatedStorage = sessionStorage.getItem("_ac");
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        const isAuthenticated = Boolean(authenticatedStorage);
        const isTvRoute = location?.pathname === "/tv";
        if (!isAuthenticated && !isTvRoute && location?.pathname !== "/") {
            navigate("/");
        }
        if (window?.location?.pathname === "/" || window?.location?.pathname === "/jobcards") {
            navigate(window?.location?.pathname, { replace: true });
        }
    }, [authenticatedStorage, location?.pathname, navigate]);

    return <React.Fragment>
        <ConfigProvider
            theme={{
                token: {
                    colorPrimary: "#FF7A00",
                    colorTextSecondary: "#333",
                    colorLink: "#FF7A00",
                    colorLinkHover: "#FF7A00",
                    fontSizeLG: "16px",
                    fontSizeHeading2: "26px",
                    colorTextPlaceholder: "#9996A0",
                    colorBorder: "lightgrey",
                },
            }}
        >
            {authenticatedStorage ? (
                <Routes>
                    <Route path="/tv" element={<TvLogin />} />
                    <Route path="/" element={<LayoutComponent />}>
                        <Route path="/CSLUpload" element={<CSLUpload />} />
                        <Route path="/SOBUpload" element={<SOBUpload />} />
                        <Route path="/KanbanUpload" element={<KabanUpload />} />
                        {/* <Route path="/Kitting" element={<Kitting />} /> */}
                        <Route path="/Dashboard" element={<AuditDashboard />} />
                        <Route path="/User" element={<User />} />
                        <Route path="/MasterData" element={<MasterData />} />
                        <Route path="/Audit" element={<AuditScreen />} />
                        <Route path="/Reports" element={<ReportScreen />} />
                        <Route path="/Invoice" element={<Invoice />} />
                        <Route path="/Monitor" element={<PartsVerification />} />
                    </Route>
                </Routes>
            ) : (
                <Routes>
                    <Route path="/tv" element={<TvLogin />} />
                    <Route path="/" element={<Login />} />
                </Routes>
            )}
        </ConfigProvider>
    </React.Fragment>
};