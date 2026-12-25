
const Svg = ({ children, size = 18 }: { children: React.ReactNode; size?: number }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        {children}
    </svg>
);
const IconArrowLeft = () => <Svg size={16}><path d="M19 12H5" /><path d="M11 6l-6 6 6 6" /></Svg>;
const IconCheck = ({ size = 14 }: { size?: number }) => <Svg size={size}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
const IconPlus = () => <Svg size={16}><path d="M12 5v14" /><path d="M5 12h14" /></Svg>;
const IconLock = () => <Svg size={14}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></Svg>;
const IconBag = ({ size = 22 }: { size?: number }) => <Svg size={size}><path d="M5 8h14l-1 12H6L5 8z" /><path d="M9 8V6a3 3 0 016 0v2" /></Svg>;

export { IconArrowLeft, IconCheck, IconPlus, IconLock, IconBag };