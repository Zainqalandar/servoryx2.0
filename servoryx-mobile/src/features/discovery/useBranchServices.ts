import { discoveryApi } from './discoveryApi';
import { isUnavailable } from './parts';
import { usePublicBranch, usePublicPage } from './queries';

type BranchScope = { companyId: string; businessId: string; branchId: string };

export function useBranchServices(
  { branchId, businessId, companyId }: BranchScope,
  search = '',
  enabled = true,
) {
  const profile = usePublicBranch(branchId);
  const branch =
    !isUnavailable(profile.error) &&
    profile.data?.id === branchId &&
    profile.data.company.id === companyId &&
    profile.data.business.id === businessId
      ? profile.data
      : undefined;
  const page = usePublicPage(
    ['branch-services', branchId, ...(search ? [search] : [])],
    (cursor, signal) =>
      discoveryApi.branchServices(branchId, cursor, signal, search),
    !!branch && enabled,
  );
  const scoped =
    branch && enabled && !isUnavailable(page.error)
      ? page.items.filter(
          item =>
            item.companyId === companyId &&
            item.businessId === businessId &&
            item.branchId === branchId,
        )
      : [];
  const services = [
    ...new Map(scoped.map(item => [item.branchServiceId, item])).values(),
  ];
  const error =
    profile.error ??
    (enabled && !page.isFetchNextPageError ? page.error : null);
  function retry() {
    profile.refetch();
    if (branch && enabled) page.refetch();
  }
  return { profile, branch, page, services, error, retry };
}
