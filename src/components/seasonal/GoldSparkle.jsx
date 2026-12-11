// Small four-point gold sparkle used as a seasonal accent next to labels.
export default function GoldSparkle({ size = 10, className = '', style }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width={size}
            height={size}
            className={`inline-block flex-shrink-0 ${className}`}
            style={style}
        >
            <path
                d="M12 0C12.8 7 17 11.2 24 12C17 12.8 12.8 17 12 24C11.2 17 7 12.8 0 12C7 11.2 11.2 7 12 0Z"
                fill="#C9973F"
            />
        </svg>
    );
}
