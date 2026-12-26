import dayjs from "dayjs";
import { audit_print_icon, disatch_icon, printer } from "../../../assets/images";

export const AUDIT_TABLE_COLUMN = ({ handlePrintAudit, handlePrintLabel, handlePrintOldFormat }) => [
    {
        title: "S.No",
        dataIndex: "sNo",
        key: "sNo",
        width: 45,
        align: "center",
        render: (_, rec, index) => index + 1,
    },
    {
        title: "Part Number",
        dataIndex: "partNumber",
        key: "partNumber",
        width: 135,
    },
    {
        title: "Week No",
        dataIndex: "weekNo",
        key: "weekNo",
        width: 85,
    },
    {
        title: "Qty",
        dataIndex: "quantity",
        key: "quantity",
        width: 45,
        align: "center",
    },
    {
        title: "Description",
        dataIndex: "description",
        key: "description",
        width: 125,
    },
    {
        title: "Pre-Verify Audit",
        dataIndex: "audit",
        key: "preVerifyAudit",
        width: 115,
        align: "center",
        render: (_, auditRecord) => auditRecord?.isParentPart && auditRecord?.weekNo ? <img style={{ cursor: "pointer" }} src={printer} onClick={() => handlePrintOldFormat(auditRecord)} alt="Audit report (old format)" title="Audit report (old format)" /> : "-",
    },
    {
        title: "Post-Verify Audit",
        dataIndex: "audit",
        key: "postVerifyAudit",
        width: 120,
        align: "center",
        render: (_, auditRecord) => auditRecord?.isParentPart && auditRecord?.weekNo ? <img style={{ cursor: "pointer" }} src={audit_print_icon} onClick={() => handlePrintAudit(auditRecord, "AUDIT")} alt="Audit report" title="Audit report" /> : "-",
    },
    {
        title: "Dispatch",
        dataIndex: "dispatch",
        key: "dispatch",
        width: 75,
        align: "center",
        render: (_, dispatchRecord) => dispatchRecord?.isParentPart && dispatchRecord?.status !== "NOT_AUDIT" && dispatchRecord?.weekNo ? <img style={{ cursor: "pointer" }} onClick={() => handlePrintAudit(dispatchRecord, "DISPATCH")} src={disatch_icon} alt="" /> : "-",
    },
    // {
    //     title: "Manual Label",
    //     key: "labelPrint",
    //     width: 100,
    //     render: (record) => (record?.isParentPart && record?.type === "MANUAL") ? <img style={{ cursor: "pointer" }} src={printer} alt="label" onClick={() => handlePrintLabel(record)} /> : "-"
    // },
    {
        title: "CR Date",
        dataIndex: "date",
        key: "date",
        width: 92,
        align: "center",
        render: (_, auditRecord) => <p>{auditRecord?.date ? dayjs(auditRecord?.date).format("DD-MM-YYYY") : "-"}</p>
    },
    {
        title: "Kanban Date",
        dataIndex: "kanbanDate",
        key: "kanbanDate",
        width: 95,
        align: "center",
        render: (_, kanbanRecord) => <p>{kanbanRecord?.kanbanDate ? dayjs(kanbanRecord?.kanbanDate).format("DD-MM-YYYY") : "-"}</p>
    },
    {
        title: "Audit Date",
        dataIndex: "date",
        key: "date",
        width: 92,
        align: "center",
        render: (_, auditRecord) => <p>{auditRecord?.auditDate ? dayjs(auditRecord?.auditDate).format("DD-MM-YYYY") : "-"}</p>
    },
    {
        title: "Dispatch Date",
        dataIndex: "dispatchDate",
        key: "date",
        width: 102,
        align: "center",
        render: (_, auditRecord) => <p>{auditRecord?.dispatchDate ? dayjs(auditRecord?.dispatchDate).format("DD-MM-YYYY") : "-"}</p>
    },
    {
        title: "Packing Date",
        key: "packingDate",
        width: 100,
        align: "center",
        render: (auditRecord) => <p>{auditRecord?.packingDate ? dayjs(auditRecord?.packingDate).format("DD-MM-YYYY") : "-"}</p>
    },
    {
        title: "BOM Qty",
        dataIndex: "bomQty",
        key: "bomQty",
        width: 75,
        align: "center",
    },
];

// Sum of the column widths above: the table scrolls sideways below this instead of cutting off headers.
export const AUDIT_TABLE_WIDTH = 1301;

export const colorStatus = [
    { label: "Not Audit", color: "#000", bgColor: "#fff2e8" },
    { label: "Audit", color: "#000", bgColor: "#e6f7ff" },
    { label: "Dispatch", color: "#000", bgColor: "#f6ffed" }
]