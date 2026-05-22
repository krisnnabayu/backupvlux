import { useAuth } from '../context/AuthContext';

/**
 * Hook to check if the current user belongs to any division
 * mapped to the "Fiberzone Logic" rule group in the organization config.
 *
 * Users matched by this hook are:
 *   - Redirected to the Fiberzone Dashboard upon login
 *   - Restricted from the main dashboard
 *   - Eligible for Fiberzone schedule assignment
 *
 * This replaces the old hardcoded "Enterprise Solution" string check
 * with a dynamic lookup against orgConfig.division_mappings.fiberzone_division_ids.
 *
 * @returns {boolean} true if the user's division_id is in the fiberzone_division_ids array
 */
export const useIsFiberzoneUser = () => {
  const { user, orgConfig } = useAuth();

  if (!user || !orgConfig) return false;

  const mappings = orgConfig?.division_mappings || {};

  // Multi-select array (new)
  const fiberzoneIds = Array.isArray(mappings.fiberzone_division_ids)
    ? [...mappings.fiberzone_division_ids]
    : [];

  // Auto-migrate legacy single field
  const legacyId = mappings.fiberzone_division_id;
  if (legacyId && !fiberzoneIds.includes(legacyId)) {
    fiberzoneIds.push(legacyId);
  }

  // Check by division_id (preferred, ID-based)
  if (user.division_id && fiberzoneIds.includes(user.division_id)) {
    return true;
  }

  return false;
};

/**
 * @deprecated Use useIsFiberzoneUser instead.
 * Kept as an alias to avoid mass renames across the codebase.
 */
export const useIsEnterpriseSolution = useIsFiberzoneUser;
