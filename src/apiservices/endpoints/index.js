const {
    REACT_APP_MASTER_DEV_BASE_URL: MASTER_DEV_BASE_URL,
} = process.env;

//Master
export const LOGIN = `${MASTER_DEV_BASE_URL}user/login`;
export const USER = `${MASTER_DEV_BASE_URL}user`;
export const KITTING = `${MASTER_DEV_BASE_URL}barcode-kitting`;
export const KITTINGINFO = `${MASTER_DEV_BASE_URL}barcode-kitting-info`;
export const MISSING_PART_NO = `${KITTINGINFO}/missingBarcodes`;
export const CONFIG = `${MASTER_DEV_BASE_URL}config`;

//SOB

export const SOCBASEURL = `${MASTER_DEV_BASE_URL}sob`;

//KANBAN

export const KANBANBASEURL = `${MASTER_DEV_BASE_URL}kanban`;

//CSL

export const CSLBASEURL = `${MASTER_DEV_BASE_URL}csl`;
export const REPORTBASEURL = `${CSLBASEURL}/report`;
export const DASHBOARDBASEURL = `${CSLBASEURL}/dashboard`;

//Master Date
export const MASTERDATA_URL = `${MASTER_DEV_BASE_URL}master-data`;
export const PARTS_VERIFICATION_URL = `${MASTER_DEV_BASE_URL}csl`;

//TV Access
export const TV_ACCESS_URL = `${MASTER_DEV_BASE_URL}tv-access`;
export const TV_ACCESS_REQUEST = `${TV_ACCESS_URL}/request`;
export const TV_ACCESS_TOKEN = `${TV_ACCESS_URL}/token`;
export const MONITOR_ACTIVE_SESSIONS_URL = `${PARTS_VERIFICATION_URL}/monitoring/get_active_sessions_users_details`;
export const MONITOR_LIVE_STREAM_URL = `${PARTS_VERIFICATION_URL}/monitoring/live_stream`;









