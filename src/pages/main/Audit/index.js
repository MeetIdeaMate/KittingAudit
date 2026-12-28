import React, { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { UiCounterBatch, UiSelect, UiTable } from "../../../components"
import { AUDIT_TABLE_COLUMN, AUDIT_TABLE_WIDTH, colorStatus, } from "./config";
import AuditReport from "./auditPrint";
import AuditReportOldFormat from "./auditPrintOldFormat";
import { useReactToPrint } from "react-to-print";
import { DispatchModal } from "./dispatchModal";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "../../../actions";
import { CONFIG, CSLBASEURL } from "../../../apiservices/endpoints";
import { useDispatch } from "react-redux";
import { loaderReducer } from "../../../reducers/loader.reducer";
import { showToast } from "../../../components/UiToastNotification";
import dayjs from "dayjs";
import { reportTypeOptions } from "../reports/config";
import { LabelPrint } from "./labelPrint";

const AUDIT_PAGE_STYLE = `
    @page {
      size: A4 landscape;
      margin: 0mm 0mm !important;
    }

    html, body {
      background: white !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    table {
      border-collapse: collapse !important;
    }

    table, th, td {
      border: 1px solid #000 !important;
    }
  `;

const PrintAuditPDF = React.forwardRef((props, ref) => (
    <div ref={ref}>
        <AuditReport selectedRecord={props?.selectedRecord} vendorName={props?.vendorName} />
    </div>
));

const PrintAuditOldFormatPDF = React.forwardRef((props, ref) => (
    <div ref={ref}>
        <AuditReportOldFormat selectedRecord={props?.selectedRecord} vendorName={props?.vendorName} />
    </div>
));

const PrintManualLabel = React.forwardRef((props, ref) => (
    <div ref={ref}>
        <LabelPrint stickers={props?.selectedRecord} />
    </div>
));

export const AuditScreen = () => {

    const printRef = useRef();
    const labelPrintRef = useRef();
    const oldFormatPrintRef = useRef();
    const dispatch = useDispatch();
    const queryClient = useQueryClient();
    const changeAuditStatus = (partNo, auditPayload) => api.put(`${CSLBASEURL}/update_csl_details_status/${encodeURIComponent(partNo)}`, auditPayload);
    const markPacking = (id, payload) => api.patch(`${CSLBASEURL}/mark_packing/${id}`, payload);

    const [isOpenDispatch, setIsOpenDispatch] = useState(false);
    const [isCallCRNumber, setIsCallCRNumber] = useState(false);
    const [filters, setFilters] = useState({ crNumber: "", finNmber: "", reportType: "" });
    const [cslSource, setCslSource] = useState({ crNumber: [], finNmber: [] });
    const [auditSource, setAuditSource] = useState([]);
    const [currentStatus, setCurrentStatus] = useState("");
    const [selectedRecord, setSelectedRecord] = useState({});
    const [vendorName, setVendorName] = useState("");
    // Stays true from the click until the print frame is handed to the browser's print preview (or printing fails).
    const [isPreparingPrint, setIsPreparingPrint] = useState(false);
    const printFrame = (iframe) => {
        setIsPreparingPrint(false);
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        return Promise.resolve();
    };
    const [isOpenLabel, setIsOpenLabel] = useState(false);
    const [oldFormatRecord, setOldFormatRecord] = useState({});

    const { isFetching: isFetchingCRNumbers, refetch: refetchCRNumbers } = useQuery(["GET_CR_NUMBERS_DETAILS", filters?.crNumber, filters?.reportType],
        () => api.get(`${CSLBASEURL}/get_csl_details?${filters?.crNumber ? `&crNumber=${filters?.crNumber}` : ""}${filters?.reportType ? `&status=${filters?.reportType}` : ""}`), {
        enabled: true,
        refetchOnWindowFocus: false,
        onSuccess: crNumberResponse => {
            if (crNumberResponse?.statusCode === 200) {
                setIsCallCRNumber(false);
                const cslDetails = crNumberResponse?.result?.cslDetails || [];
                const source = cslDetails?.map(csl => ({ key: csl, value: csl }));
                setCslSource(prev => ({ crNumber: !filters?.crNumber ? source : prev?.crNumber, finNmber: filters?.crNumber ? source : [] }));
                if (!filters?.crNumber) {
                    setFilters(prev => ({ ...prev, crNumber: cslDetails?.[0] }));
                    setIsCallCRNumber(true);
                }
            } else {
                showToast.error("Error", crNumberResponse?.response?.data?.error?.message);
            }
        },
    });

    const { isFetching: isFetchingGetAllAudit, refetch: refetchGetAllAudit } = useQuery(["GET_ALL_AUDIT_DETAILS", filters?.crNumber, filters?.finNmber, filters?.reportType],
        () => api.get(`${CSLBASEURL}/audit_details?crNumber=${filters?.crNumber}${filters?.finNmber ? `&fimNumber=${filters?.finNmber}` : ""}${filters?.reportType ? `&status=${filters?.reportType}` : ""}`), {
        enabled: Boolean(filters?.crNumber || filters?.finNmber || filters?.reportType),
        refetchOnWindowFocus: false,
        onSuccess: getAllAuditResponse => {
            if (getAllAuditResponse?.statusCode === 200) {
                const auditDetails = getAllAuditResponse?.result?.auditDetails || [];
                const auditMap = auditDetails?.flatMap(mapDetails => [
                    {
                        ...mapDetails,
                        partNumber: mapDetails?.parentPartNumber,
                        isParentPart: true,
                    },
                    ...mapDetails?.partDetails?.map(part => ({
                        ...part,
                        parentPartNumber: mapDetails?.parentPartNumber,
                        crNumber: mapDetails?.crNumber,
                        fimNumber: mapDetails?.fimNumber,
                        isParentPart: false
                    }))
                ]);
                setAuditSource(auditMap || []);
                setIsCallCRNumber(false);
            } else {
                showToast.error("Error", getAllAuditResponse?.response?.data?.error?.message);
            }
        },
    });

    useQuery(["FETCH_CONFIG", ""], () => api.get(`${CONFIG}/VENDORNAME`), {
        onSuccess: (configResponse) => {
            const vendorname = configResponse?.configuration?.[0];
            setVendorName(vendorname);
        },
        enabled: true,
        refetchOnWindowFocus: false
    });

    const handlePrint = useReactToPrint({
        content: () => isOpenLabel ? labelPrintRef.current : printRef.current,
        print: printFrame,
        onPrintError: () => setIsPreparingPrint(false),
        onAfterPrint: () => {
            if (selectedRecord?.status === "NOT_AUDIT") {
                refetchGetAllAudit();
            }
            setSelectedRecord({});
            setCurrentStatus("");
        },
        pageStyle: AUDIT_PAGE_STYLE,
    });

    const printOldFormat = useReactToPrint({
        content: () => oldFormatPrintRef.current,
        print: printFrame,
        onPrintError: () => setIsPreparingPrint(false),
        pageStyle: AUDIT_PAGE_STYLE,
    });

    const handleLabelPrint = useReactToPrint({
        content: () => labelPrintRef.current,
        print: printFrame,
        onPrintError: () => setIsPreparingPrint(false),
        onAfterPrint: () => {
            setSelectedRecord({});
            setCurrentStatus("");
            setIsOpenLabel(false);
        },
        pageStyle: `
        @page { size: 4in 6in !important; margin: 0; }
        html, body { background: white !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    `,
    });

    // A mutation, not a prefetched query: every click sends its own request. A shared query key
    // reused an in-flight request, so a second click on another row could skip its API call.
    const { mutate: updateAuditStatus, isLoading: isFetchingAuditUpdate } = useMutation(
        ({ partNo, payload }) => changeAuditStatus(partNo, payload),
        {
            onSuccess: (auditResponse, { status }) => {
                if (auditResponse?.status === 200) {
                    if (status === "AUDIT") {
                        handlePrint();
                    } else {
                        setIsOpenDispatch(false);
                        refetchGetAllAudit();
                        setSelectedRecord({});
                        setCurrentStatus("");
                    }
                    showToast.success("Success", auditResponse?.data?.result?.updateCslDetails || "Update successfully");
                } else {
                    setIsPreparingPrint(false);
                    showToast.error("Error", auditResponse?.response?.data?.error?.message || auditResponse?.response?.data?.message);
                }
            },
            onError: (error) => {
                setIsPreparingPrint(false);
                showToast.error("Error", error?.response?.data?.error?.message || error?.message || "Audit status update failed");
            },
        }
    );

    const { isFetching: isFecthingManualPacking } = useQuery(["UPDATE_MANUAL_PACKING", ""], markPacking, {
        onSuccess: (markPackingResponse) => {
            if (markPackingResponse?.status === 200) {
                showToast.success("Success", markPackingResponse?.data?.result?.isPacking);
                setIsPreparingPrint(true);
                setIsOpenLabel(true);
                refetchGetAllAudit();
            }
        },
        enabled: false,
        refetchOnWindowFocus: false
    });

    const handlePrintAudit = (auditRec, status, date) => {
        setCurrentStatus(status);
        setSelectedRecord(auditRec);
        let payload = {
            date: date ? dayjs(date).format('YYYY-MM-DDTHH:mm:ss.SSS[Z]') : dayjs().format('YYYY-MM-DDTHH:mm:ss.SSS[Z]'),
            userId: sessionStorage.getItem("userId"),
        }
        // Printing starts now when the status update is sent, or when the report is printed directly.
        if (status === "AUDIT" && (!auditRec?.auditDate || auditRec?.status !== "NOT_AUDIT")) {
            setIsPreparingPrint(true);
        }
        if ((status === "AUDIT" && !auditRec?.auditDate) || (status === "DISPATCH" && date)) {
            payload.status = status;
            updateAuditStatus({ partNo: auditRec?.cslDetailInfoId, payload, status });
        } else if (status === "DISPATCH") {
            setIsOpenDispatch(true);
        }
    };

    // Print only: does not change the audit status.
    const handlePrintOldFormat = (auditRec) => {
        // The report must be rendered with this record before its content is copied for printing.
        setIsPreparingPrint(true);
        flushSync(() => setOldFormatRecord(auditRec));
        printOldFormat();
    };

    const handlePrintLabel = (labelDetails) => {
        setSelectedRecord(labelDetails);
        if (!labelDetails?.packingDate) {
            queryClient.prefetchQuery(["UPDATE_MANUAL_PACKING", ""], () => markPacking(labelDetails?.cslDetailInfoId, { date: new Date().toISOString() }));
        }
        else {
            setIsPreparingPrint(true);
            setIsOpenLabel(true);
        }
    };

    const handleFiltersChange = (fileldalue, fieldName) => {
        setFilters(prev => ({
            ...prev,
            [fieldName]: fileldalue,
            ...(fieldName === "reportType" ? { crNumber: "", finNmber: "" } : {}),
            ...(fieldName === "crNumber" ? { finNmber: "" } : {})
        }));
        if (fieldName === "reportType" || fieldName === "crNumber") {
            setIsCallCRNumber(true);
        }
    };

    useEffect(() => {
        if ((currentStatus === "AUDIT" && selectedRecord?.status !== "NOT_AUDIT")) {
            handlePrint();
        }
    }, [currentStatus, selectedRecord?.status, isOpenLabel, handlePrint]);

    useEffect(() => {
        if (isOpenLabel) {
            handleLabelPrint();
        }
    }, [isOpenLabel, handleLabelPrint]);

    useEffect(() => {
        if (filters?.crNumber) {
            refetchGetAllAudit();
        } else {
            setAuditSource([]);
        }
    }, [filters, refetchGetAllAudit]);

    useEffect(() => {
        if (isCallCRNumber) {
            refetchCRNumbers();
        }
    }, [isCallCRNumber, refetchCRNumbers]);

    useEffect(() => {
        let isLoading = isFetchingCRNumbers || isFetchingGetAllAudit || isFetchingAuditUpdate || isPreparingPrint;
        dispatch(loaderReducer(isLoading));
    }, [dispatch, isFetchingCRNumbers, isFetchingGetAllAudit, isFetchingAuditUpdate, isPreparingPrint]);

    return <div className="audit-page">
        <div className="audit-header" style={{ display: "flex", justifyContent: "space-between", padding: "0 5px" }}>
            <div className="flexible-start">
                <h3>Audit</h3> <UiCounterBatch primary >{auditSource?.length || 0}</UiCounterBatch>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                <div className="status-wrapper">
                    {colorStatus?.map((status, index) => (
                        <div className="excel-title-box" key={index}>
                            <div
                                className="status-dot"
                                style={{
                                    border: `1px solid ${status?.color}`,
                                    backgroundColor: status?.bgColor,
                                }}
                            />
                            <p>{status?.label}</p>
                        </div>
                    ))}
                </div>
                <UiSelect
                    options={reportTypeOptions()?.filter(inv => inv?.key !== "INVOICE")}
                    isStyle={true}
                    style={{ width: "130px" }}
                    placeholder="Audit status"
                    value={filters?.reportType || null}
                    onChange={(selectValue) => handleFiltersChange(selectValue, "reportType",)}
                />
                <UiSelect
                    isStyle={true}
                    allowClear={false}
                    options={cslSource?.crNumber || []}
                    style={{ width: "150px" }}
                    value={filters?.crNumber || null}
                    onChange={fileldalue => handleFiltersChange(fileldalue, "crNumber")}
                />
                <UiSelect
                    isStyle={true}
                    options={cslSource?.finNmber || []}
                    style={{ width: "150px" }}
                    placeholder={"Select fimNo"}
                    value={filters?.finNmber || null}
                    onChange={fileldalue => handleFiltersChange(fileldalue, "finNmber")}
                />
            </div>
        </div>
        <div className="audit-body">
            <UiTable
                className="ChangeTablePadding"
                scroll={{ x: AUDIT_TABLE_WIDTH }}
                columns={AUDIT_TABLE_COLUMN({ handlePrintAudit, handlePrintLabel, handlePrintOldFormat })}
                dataSource={auditSource || []}
                rowClassName={(record) =>
                    record?.isParentPart ? (record?.status === "DISPATCH" ? "parent-part-row-comleted" : record?.status === "AUDIT" ? "parent-part-row-inprogross" : record?.status === "NOT_AUDIT" ? "parent-part-row" : "") : ""
                }
                pagination={false}
            />
        </div>
        <div style={{ display: "none", width: "100%" }}>
            <PrintAuditPDF
                selectedRecord={selectedRecord}
                ref={printRef}
                vendorName={vendorName}
            />
        </div>
        <div style={{ display: "none", width: "100%" }}>
            <PrintAuditOldFormatPDF
                selectedRecord={oldFormatRecord}
                ref={oldFormatPrintRef}
                vendorName={vendorName}
            />
        </div>
        {isOpenDispatch && <DispatchModal isFetchingAuditUpdate={isFetchingAuditUpdate} open={isOpenDispatch} handleClose={(isCheck, date) => {
            if (isCheck && date) {
                handlePrintAudit(selectedRecord, currentStatus, date);
            } else {
                setIsOpenDispatch(false);
            }
        }} />}
        <div style={{ display: "none", width: "100%" }}>
            <PrintManualLabel ref={labelPrintRef} selectedRecord={selectedRecord} />
        </div>
    </div>
}