import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { discoveryApi, type PublicService } from './discoveryApi';
import type { ExploreStack } from './navigation';
import { isUnavailable } from './parts';
import { useBranchServices } from './useBranchServices';

type ViewerParams = ExploreStack['BranchServiceViewer' | 'ServiceDetail'];

function useServiceDetail(
  branchId: string,
  serviceId: string | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['discovery', 'service', branchId, serviceId],
    queryFn: ({ signal }) => discoveryApi.service(branchId, serviceId!, signal),
    enabled: !!serviceId && enabled,
  });
}

function matchesOffering(
  service: PublicService,
  params: ViewerParams,
  serviceId: string,
  offeringId: string,
) {
  return (
    service.branchServiceId === offeringId &&
    service.serviceId === serviceId &&
    service.companyId === params.companyId &&
    service.businessId === params.businessId &&
    service.branchId === params.branchId
  );
}

export function useViewerServices(params: ViewerParams, enabled: boolean) {
  const catalogue = useBranchServices(params);
  const direct = 'serviceId' in params ? params : undefined;
  const [chosenId, setActiveId] = useState(direct?.branchServiceId);
  const [searchResult, setSearchResult] = useState<PublicService>();
  const activeId = chosenId ?? catalogue.services[0]?.branchServiceId;
  // Pin the first offering once it loads so refreshes can't change the selection.
  useEffect(() => {
    if (!chosenId && activeId) setActiveId(activeId);
  }, [chosenId, activeId]);
  const onEntry = !!direct && activeId === direct.branchServiceId;
  // A search result may be beyond the first page of the branch catalogue.
  // Keep the original offering available while paging through its neighbours.
  const entry = useServiceDetail(
    params.branchId,
    direct?.serviceId,
    enabled && onEntry,
  );
  const first =
    direct &&
    entry.data &&
    !isUnavailable(entry.error) &&
    matchesOffering(
      entry.data,
      params,
      direct.serviceId,
      direct.branchServiceId,
    )
      ? entry.data
      : undefined;
  let services = direct
    ? catalogue.services.filter(
        item => item.branchServiceId !== direct.branchServiceId,
      )
    : catalogue.services;
  if (first) services.unshift(first);
  // A filtered search can find a service outside the loaded unfiltered pages.
  // Keep it near the start so selecting it doesn't trigger every remaining page.
  if (
    searchResult &&
    searchResult.branchId === params.branchId &&
    searchResult.businessId === params.businessId &&
    searchResult.companyId === params.companyId &&
    !services.some(
      item => item.branchServiceId === searchResult.branchServiceId,
    )
  ) {
    services = [...services];
    services.splice(first ? 1 : 0, 0, searchResult);
  }
  function chooseService(service: PublicService) {
    if (
      !services.some(item => item.branchServiceId === service.branchServiceId)
    )
      setSearchResult(service);
    setActiveId(service.branchServiceId);
  }
  const position = services.findIndex(
    item => item.branchServiceId === activeId,
  );
  const selected = services[position];
  const pageDetail = useServiceDetail(
    params.branchId,
    onEntry ? undefined : selected?.serviceId,
    enabled && !onEntry,
  );
  const detail = onEntry ? entry : pageDetail;
  const current =
    selected &&
    detail.data &&
    !isUnavailable(detail.error) &&
    matchesOffering(detail.data, params, selected.serviceId, activeId)
      ? detail.data
      : undefined;

  // Loading suggestions can fail independently of the service itself.
  const error = direct ? catalogue.profile.error : catalogue.error;
  return {
    ...catalogue,
    activeId,
    setActiveId,
    chooseService,
    services,
    position,
    selected,
    detail,
    current,
    direct,
    error,
  };
}
