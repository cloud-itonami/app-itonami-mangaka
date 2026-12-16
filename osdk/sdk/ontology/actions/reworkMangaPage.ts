import type {
  ActionDefinition,
  ActionMetadata,
  ActionParam,
  ActionReturnTypeForOptions,
  ApplyActionOptions,
  ApplyBatchActionOptions,
} from '@osdk/client';
import { $osdkMetadata } from '../../OntologyMetadata.js';

export namespace reworkMangaPage {
  // Represents the definition of the parameters for the action
  export type ParamsDefinition = {
    blobCid: {
      displayName: 'BlobCid';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    canonicalTargetId: {
      displayName: 'CanonicalTargetId';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    createdAt: {
      displayName: 'CreatedAt';
      multiplicity: false;
      nullable: false;
      type: 'timestamp';
    };
    egressPermitted: {
      displayName: 'EgressPermitted';
      multiplicity: false;
      nullable: false;
      type: 'boolean';
    };
    entityId: {
      displayName: 'EntityId';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    executionMode: {
      displayName: 'ExecutionMode';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    governanceStatus: {
      displayName: 'GovernanceStatus';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    isReworked: {
      displayName: 'IsReworked';
      multiplicity: false;
      nullable: true;
      type: 'boolean';
    };
    komawariLayoutId: {
      displayName: 'KomawariLayoutId';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    ontologyVerificationState: {
      displayName: 'OntologyVerificationState';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    pageOrder: {
      displayName: 'PageOrder';
      multiplicity: false;
      nullable: false;
      type: 'integer';
    };
    renderQualityScore: {
      displayName: 'RenderQualityScore';
      multiplicity: false;
      nullable: true;
      type: 'double';
    };
    repositoryAnchorId: {
      displayName: 'RepositoryAnchorId';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    updatedAt: {
      displayName: 'UpdatedAt';
      multiplicity: false;
      nullable: true;
      type: 'timestamp';
    };
    validationDigest: {
      displayName: 'ValidationDigest';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
  };

  /**
   * Mark a published manga page as reworked by a human artist, incrementing the rework count on the parent work.
   */
  export interface Params {
    readonly blobCid: ActionParam.PrimitiveType<'string'>;

    readonly canonicalTargetId?: ActionParam.PrimitiveType<'string'> | null;

    readonly createdAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly egressPermitted: ActionParam.PrimitiveType<'boolean'>;

    readonly entityId: ActionParam.PrimitiveType<'string'>;

    readonly executionMode: ActionParam.PrimitiveType<'string'>;

    readonly governanceStatus: ActionParam.PrimitiveType<'string'>;

    readonly isReworked?: ActionParam.PrimitiveType<'boolean'> | null;

    readonly komawariLayoutId: ActionParam.PrimitiveType<'string'>;

    readonly ontologyVerificationState?: ActionParam.PrimitiveType<'string'> | null;

    readonly pageOrder: ActionParam.PrimitiveType<'integer'>;

    readonly renderQualityScore?: ActionParam.PrimitiveType<'double'> | null;

    readonly repositoryAnchorId?: ActionParam.PrimitiveType<'string'> | null;

    readonly updatedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly validationDigest: ActionParam.PrimitiveType<'string'>;
  }

  // Represents a fqn of the action
  export interface Signatures {
    /**
     * Mark a published manga page as reworked by a human artist, incrementing the rework count on the parent work.
     */
    applyAction<OP extends ApplyActionOptions>(
      args: reworkMangaPage.Params,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;

    batchApplyAction<OP extends ApplyBatchActionOptions>(
      args: ReadonlyArray<reworkMangaPage.Params>,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;
  }
}

/**
 * Mark a published manga page as reworked by a human artist, incrementing the rework count on the parent work.
 *
 * **Note on null values:** _For optional parameters, explicitly providing a null value instead of undefined
 * can change the behavior of the applied action. If prefills are configured, null prevents them
 * from being applied. If a parameter modifies an object's property, null will clear the data from
 * the object, whereas undefined would not modify that property._
 * @param {ActionParam.PrimitiveType<"string">} blobCid
 * @param {ActionParam.PrimitiveType<"string">} [canonicalTargetId]
 * @param {ActionParam.PrimitiveType<"timestamp">} createdAt
 * @param {ActionParam.PrimitiveType<"boolean">} egressPermitted
 * @param {ActionParam.PrimitiveType<"string">} entityId
 * @param {ActionParam.PrimitiveType<"string">} executionMode
 * @param {ActionParam.PrimitiveType<"string">} governanceStatus
 * @param {ActionParam.PrimitiveType<"boolean">} [isReworked]
 * @param {ActionParam.PrimitiveType<"string">} komawariLayoutId
 * @param {ActionParam.PrimitiveType<"string">} [ontologyVerificationState]
 * @param {ActionParam.PrimitiveType<"integer">} pageOrder
 * @param {ActionParam.PrimitiveType<"double">} [renderQualityScore]
 * @param {ActionParam.PrimitiveType<"string">} [repositoryAnchorId]
 * @param {ActionParam.PrimitiveType<"timestamp">} [updatedAt]
 * @param {ActionParam.PrimitiveType<"string">} validationDigest
 */
export interface reworkMangaPage extends ActionDefinition<reworkMangaPage.Signatures> {
  __DefinitionMetadata?: {
    apiName: 'reworkMangaPage';
    description: 'Mark a published manga page as reworked by a human artist, incrementing the rework count on the parent work.';
    displayName: 'Rework Manga Page';
    modifiedEntities: {
      MangaPage: {
        created: true;
        modified: false;
      };
    };
    parameters: reworkMangaPage.ParamsDefinition;
    rid: 'ri.action.rework-manga-page';
    status: 'ACTIVE';
    type: 'action';
    unsanitizedApiName: 'rework-manga-page';

    signatures: reworkMangaPage.Signatures;
  };
  apiName: 'reworkMangaPage';
  type: 'action';
  unsanitizedApiName: 'rework-manga-page';
  osdkMetadata: typeof $osdkMetadata;
}

export const reworkMangaPage: reworkMangaPage = {
  apiName: 'reworkMangaPage',
  type: 'action',
  unsanitizedApiName: 'rework-manga-page',
  osdkMetadata: $osdkMetadata,
};
