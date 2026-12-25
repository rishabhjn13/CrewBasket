import React from 'react';

interface FormFieldProps {
    id: string;
    label: string;
    error?: string;
    classNames: {
        fieldGroup: string;
        label: string;
        errorMsg: string;
    };
    children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({
    id,
    label,
    error,
    classNames,
    children,
}) => (
    <div className={classNames.fieldGroup}>
        <label className={classNames.label} htmlFor={id}>
            {label}
        </label>
        {children}
        {error && <span className={classNames.errorMsg}>{error}</span>}
    </div>
);