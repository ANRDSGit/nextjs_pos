'use client'

import React, { useState, useRef, useEffect } from 'react'

export interface Option {
  value: string | number
  label: string
}

interface MultiSelectProps {
  options: Option[]
  selected: (string | number)[]
  onChange: (selected: (string | number)[]) => void
  placeholder?: string
  label?: string
}

export default function MultiSelect({
  options,
  selected,
  onChange,
  placeholder = 'Select items...',
  label
}: MultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const filteredOptions = options.filter(option =>
    option.label.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleSelect = (value: string | number) => {
    if (selected.includes(value)) {
      onChange(selected.filter(item => item !== value))
    } else {
      onChange([...selected, value])
    }
  }

  const handleSelectAll = () => {
    if (selected.length === options.length) {
      onChange([])
    } else {
      onChange(options.map(o => o.value))
    }
  }

  const isAllSelected = options.length > 0 && selected.length === options.length

  // Generate display text
  const getDisplayText = () => {
    if (selected.length === 0) return placeholder
    if (selected.length === options.length) return `All ${label ? label : 'items'} selected`
    if (selected.length === 1) {
      const option = options.find(o => o.value === selected[0])
      return option ? option.label : placeholder
    }
    return `${selected.length} selected`
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {label && <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">{label}</label>}
      
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full text-left bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 dark:text-white"
      >
        <span className="block truncate">{getDisplayText()}</span>
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute z-10 w-full mt-1 bg-white dark:bg-zinc-800 shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm border border-zinc-200 dark:border-zinc-700">
          
          {/* Search Input */}
          <div className="sticky top-0 z-10 bg-white dark:bg-zinc-800 p-2 border-b border-zinc-200 dark:border-zinc-700">
             <input
              type="text"
              className="w-full p-1 px-2 text-sm border border-zinc-300 dark:border-zinc-600 rounded bg-zinc-50 dark:bg-zinc-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Select All Option */}
           {filteredOptions.length > 0 && searchTerm === '' && (
            <div
              className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-zinc-100 dark:hover:bg-zinc-700/50 text-emerald-600 font-medium border-b border-zinc-200 dark:border-zinc-700"
              onClick={handleSelectAll}
            >
               <div className="flex items-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    readOnly
                    className="h-4 w-4 text-emerald-600 focus:ring-emerald-500 border-gray-300 rounded"
                  />
                  <span className="ml-3 block truncate text-sm">Select All</span>
               </div>
            </div>
           )}

          {/* Options List */}
          {filteredOptions.length === 0 ? (
             <div className="cursor-default select-none relative py-2 pl-3 pr-9 text-zinc-500">
               No results found
             </div>
          ) : (
            filteredOptions.map((option) => {
              const isSelected = selected.includes(option.value)
              return (
                <div
                  key={option.value}
                  className={`cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-zinc-100 dark:hover:bg-zinc-700/50 ${isSelected ? 'bg-emerald-50 dark:bg-emerald-900/20' : ''}`}
                  onClick={() => handleSelect(option.value)}
                >
                  <div className="flex items-center">
                     <input
                        type="checkbox"
                        checked={isSelected}
                        readOnly
                        className="h-4 w-4 text-emerald-600 focus:ring-emerald-500 border-gray-300 rounded pointer-events-none"
                      />
                    <span className={`ml-3 block truncate ${isSelected ? 'font-medium text-emerald-800 dark:text-emerald-200' : 'text-zinc-900 dark:text-zinc-100'}`}>
                      {option.label}
                    </span>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
