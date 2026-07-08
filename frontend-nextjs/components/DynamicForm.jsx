"use client";

import React, { useEffect, useState } from 'react';

export default function DynamicForm({ schema, value = {}, onChange }) {
  const [formValue, setFormValue] = useState(value || {});

  useEffect(() => {
    setFormValue(value || {});
  }, [value]);

  useEffect(() => {
    if (onChange) onChange(formValue);
  }, [formValue]);

  if (!schema || schema.type !== 'object' || !schema.properties) {
    return <div className="text-sm text-gray-400">No dynamic fields for this category.</div>;
  }

  const handleFieldChange = (key, val) => {
    setFormValue(prev => ({ ...prev, [key]: val }));
  };

  return (
    <div className="space-y-3">
      {Object.entries(schema.properties).map(([key, propSchema]) => {
        const title = propSchema.title || key;
        const required = Array.isArray(schema.required) && schema.required.includes(key);
        const val = formValue?.[key];

        if (propSchema.enum && Array.isArray(propSchema.enum)) {
          return (
            <div key={key}>
              <label className="block text-xs text-gray-400 mb-1">{title}{required ? ' *' : ''}</label>
              <select
                value={val ?? ''}
                onChange={(e) => handleFieldChange(key, e.target.value)}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
              >
                <option value="">Select...</option>
                {propSchema.enum.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
          );
        }

        switch (propSchema.type) {
          case 'number':
          case 'integer':
            return (
              <div key={key}>
                <label className="block text-xs text-gray-400 mb-1">{title}{required ? ' *' : ''}</label>
                <input
                  type="number"
                  step={propSchema.type === 'integer' ? 1 : 'any'}
                  value={val ?? ''}
                  onChange={(e) => handleFieldChange(key, e.target.value === '' ? null : Number(e.target.value))}
                  className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
                />
              </div>
            );

          case 'boolean':
            return (
              <div key={key} className="flex items-center gap-2">
                <input
                  id={`df-${key}`}
                  type="checkbox"
                  checked={Boolean(val)}
                  onChange={(e) => handleFieldChange(key, e.target.checked)}
                />
                <label htmlFor={`df-${key}`} className="text-sm text-gray-300">{title}</label>
              </div>
            );

          case 'object':
            return (
              <div key={key}>
                <label className="block text-xs text-gray-400 mb-1">{title}</label>
                <textarea
                  rows={4}
                  value={val ? JSON.stringify(val, null, 2) : ''}
                  onChange={(e) => {
                    try {
                      const parsed = e.target.value ? JSON.parse(e.target.value) : null;
                      handleFieldChange(key, parsed);
                    } catch (err) {
                      // If invalid JSON, store raw string
                      handleFieldChange(key, e.target.value);
                    }
                  }}
                  className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
                />
                <p className="text-xs text-gray-500 mt-1">Enter JSON for this field.</p>
              </div>
            );

          default:
            return (
              <div key={key}>
                <label className="block text-xs text-gray-400 mb-1">{title}{required ? ' *' : ''}</label>
                <input
                  type="text"
                  value={val ?? ''}
                  onChange={(e) => handleFieldChange(key, e.target.value)}
                  className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
                />
              </div>
            );
        }
      })}
    </div>
  );
}
