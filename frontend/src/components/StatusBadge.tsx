import React from 'react';
import { getStatusColor, formatStatus } from '../utils/format';

interface Props {
  status: string;
}

export const StatusBadge: React.FC<Props> = ({ status }) => (
  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(status)}`}>
    {formatStatus(status)}
  </span>
);
