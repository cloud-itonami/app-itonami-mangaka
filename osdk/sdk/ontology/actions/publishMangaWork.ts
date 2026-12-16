import type {
  ActionDefinition,
  ActionMetadata,
  ActionParam,
  ActionReturnTypeForOptions,
  ApplyActionOptions,
  ApplyBatchActionOptions,
} from '@osdk/client';
import { $osdkMetadata } from '../../OntologyMetadata.js';

export namespace publishMangaWork {
  // Represents the definition of the parameters for the action
  export type ParamsDefinition = {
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
    generationTimestamp: {
      displayName: 'GenerationTimestamp';
      multiplicity: false;
      nullable: true;
      type: 'timestamp';
    };
    governanceStatus: {
      displayName: 'GovernanceStatus';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    isPublished: {
      displayName: 'IsPublished';
      multiplicity: false;
      nullable: true;
      type: 'boolean';
    };
    ontologyVerificationState: {
      displayName: 'OntologyVerificationState';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    publicationStatus: {
      displayName: 'PublicationStatus';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    repositoryAnchorId: {
      displayName: 'RepositoryAnchorId';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    reworkCount: {
      displayName: 'ReworkCount';
      multiplicity: false;
      nullable: true;
      type: 'integer';
    };
    seriesName: {
      displayName: 'SeriesName';
      multiplicity: false;
      nullable: false;
      type: 'string';
    };
    title: {
      displayName: 'Title';
      multiplicity: false;
      nullable: false;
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
   * Transition a manga work from draft to published state, making its pages readable via the public reader at mangaka.itonami.cloud.
   */
  export interface Params {
    readonly canonicalTargetId?: ActionParam.PrimitiveType<'string'> | null;

    readonly createdAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly egressPermitted: ActionParam.PrimitiveType<'boolean'>;

    readonly entityId: ActionParam.PrimitiveType<'string'>;

    readonly executionMode: ActionParam.PrimitiveType<'string'>;

    readonly generationTimestamp?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly governanceStatus: ActionParam.PrimitiveType<'string'>;

    readonly isPublished?: ActionParam.PrimitiveType<'boolean'> | null;

    readonly ontologyVerificationState?: ActionParam.PrimitiveType<'string'> | null;

    readonly publicationStatus: ActionParam.PrimitiveType<'string'>;

    readonly repositoryAnchorId?: ActionParam.PrimitiveType<'string'> | null;

    readonly reworkCount?: ActionParam.PrimitiveType<'integer'> | null;

    readonly seriesName: ActionParam.PrimitiveType<'string'>;

    readonly title: ActionParam.PrimitiveType<'string'>;

    readonly updatedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly validationDigest: ActionParam.PrimitiveType<'string'>;
  }

  // Represents a fqn of the action
  export interface Signatures {
    /**
     * Transition a manga work from draft to published state, making its pages readable via the public reader at mangaka.itonami.cloud.
     */
    applyAction<OP extends ApplyActionOptions>(
      args: publishMangaWork.Params,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;

    batchApplyAction<OP extends ApplyBatchActionOptions>(
      args: ReadonlyArray<publishMangaWork.Params>,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;
  }
}

/**
 * Transition a manga work from draft to published state, making its pages readable via the public reader at mangaka.itonami.cloud.
 *
 * **Note on null values:** _For optional parameters, explicitly providing a null value instead of undefined
 * can change the behavior of the applied action. If prefills are configured, null prevents them
 * from being applied. If a parameter modifies an object's property, null will clear the data from
 * the object, whereas undefined would not modify that property._
 * @param {ActionParam.PrimitiveType<"string">} [canonicalTargetId]
 * @param {ActionParam.PrimitiveType<"timestamp">} createdAt
 * @param {ActionParam.PrimitiveType<"boolean">} egressPermitted
 * @param {ActionParam.PrimitiveType<"string">} entityId
 * @param {ActionParam.PrimitiveType<"string">} executionMode
 * @param {ActionParam.PrimitiveType<"timestamp">} [generationTimestamp]
 * @param {ActionParam.PrimitiveType<"string">} governanceStatus
 * @param {ActionParam.PrimitiveType<"boolean">} [isPublished]
 * @param {ActionParam.PrimitiveType<"string">} [ontologyVerificationState]
 * @param {ActionParam.PrimitiveType<"string">} publicationStatus
 * @param {ActionParam.PrimitiveType<"string">} [repositoryAnchorId]
 * @param {ActionParam.PrimitiveType<"integer">} [reworkCount]
 * @param {ActionParam.PrimitiveType<"string">} seriesName
 * @param {ActionParam.PrimitiveType<"string">} title
 * @param {ActionParam.PrimitiveType<"timestamp">} [updatedAt]
 * @param {ActionParam.PrimitiveType<"string">} validationDigest
 */
export interface publishMangaWork extends ActionDefinition<publishMangaWork.Signatures> {
  __DefinitionMetadata?: {
    apiName: 'publishMangaWork';
    description: 'Transition a manga work from draft to published state, making its pages readable via the public reader at mangaka.itonami.cloud.';
    displayName: 'Publish Manga Work';
    modifiedEntities: {
      MangaWork: {
        created: true;
        modified: false;
      };
    };
    parameters: publishMangaWork.ParamsDefinition;
    rid: 'ri.action.publish-manga-work';
    status: 'ACTIVE';
    type: 'action';
    unsanitizedApiName: 'publish-manga-work';

    signatures: publishMangaWork.Signatures;
  };
  apiName: 'publishMangaWork';
  type: 'action';
  unsanitizedApiName: 'publish-manga-work';
  osdkMetadata: typeof $osdkMetadata;
}

export const publishMangaWork: publishMangaWork = {
  apiName: 'publishMangaWork',
  type: 'action',
  unsanitizedApiName: 'publish-manga-work',
  osdkMetadata: $osdkMetadata,
};
