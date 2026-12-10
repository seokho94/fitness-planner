import { useContext } from 'react';
import { RepositoriesContext, type AppRepositories } from './repositoriesContext';

/** Provider 밖에서 부르면 오류 */
export function useRepositories(): AppRepositories {
  const repositories = useContext(RepositoriesContext);
  if (!repositories) throw new Error('RepositoriesContext Provider 안에서만 쓸 수 있습니다.');
  return repositories;
}
