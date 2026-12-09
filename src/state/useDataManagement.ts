import { useContext } from 'react';
import { DataManagementContext, type DataManagement } from './dataManagementContext';

/** Provider 밖에서 부르면 오류 */
export function useDataManagement(): DataManagement {
  const value = useContext(DataManagementContext);
  if (!value) throw new Error('DataManagementContext Provider 안에서만 쓸 수 있습니다.');
  return value;
}
