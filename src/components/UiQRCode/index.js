import { QRCode } from "antd";

const UiQRCode = ({
    value,
    size = 240,
    color = "#1D1D41",
    bgColor = "#FFFFFF",
    bordered = false,
    type = "svg",
    ...rest
}) => {
    return (
        <QRCode
            value={value}
            size={size}
            color={color}
            bgColor={bgColor}
            bordered={bordered}
            type={type}
            {...rest}
        />
    );
};

export default UiQRCode;
