'use client'

import React from 'react'
import Barcode from 'react-barcode'

interface BarcodeGeneratorProps {
    value: string
    format?: string
    width?: number
    height?: number
    displayValue?: boolean
    fontOptions?: string
    font?: string
    textAlign?: string
    textPosition?: string
    textMargin?: number
    fontSize?: number
    background?: string
    lineColor?: string
    margin?: number
    marginTop?: number
    marginBottom?: number
    marginLeft?: number
    marginRight?: number
}

export default function BarcodeGenerator({
    value,
    format = "CODE128",
    width = 2,
    height = 50,
    displayValue = true,
    fontSize = 12,
    background = "transparent",
    lineColor = "#000000",
    margin = 0
}: BarcodeGeneratorProps) {
    if (!value) return null

    return (
        <Barcode
            value={value}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            format={format as any}
            width={width}
            height={height}
            displayValue={displayValue}
            fontSize={fontSize}
            background={background}
            lineColor={lineColor}
            margin={margin}
        />
    )
}
