import { queryOptions } from "@tanstack/react-query";

import { getProjectWorkspace, getProjects } from "@/lib/halo.functions";

export const projectsQueryOptions = () =>
  queryOptions({
    queryKey: ["halo", "projects"],
    queryFn: () => getProjects(),
    staleTime: 15_000,
  });

export const projectQueryOptions = (projectId: string) =>
  queryOptions({
    queryKey: ["halo", "project", projectId],
    queryFn: () => getProjectWorkspace({ data: { projectId } }),
    staleTime: 10_000,
  });