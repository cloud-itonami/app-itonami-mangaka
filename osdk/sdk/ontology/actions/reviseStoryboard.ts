import type {
  ActionDefinition,
  ActionMetadata,
  ActionParam,
  ActionReturnTypeForOptions,
  ApplyActionOptions,
  ApplyBatchActionOptions,
} from '@osdk/client';
import { $osdkMetadata } from '../../OntologyMetadata.js';

export namespace reviseStoryboard {
  // Represents the definition of the parameters for the action
  export type ParamsDefinition = {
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
    isApproved: {
      displayName: 'IsApproved';
      multiplicity: false;
      nullable: false;
      type: 'boolean';
    };
    revisionCount: {
      displayName: 'RevisionCount';
      multiplicity: false;
      nullable: false;
      type: 'integer';
    };
    sourcePageCid: {
      displayName: 'SourcePageCid';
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
   * Increments the revisionCount on a storyboard EDN record after human reworking of an AI-generated page.
   */
  export interface Params {
    readonly createdAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly egressPermitted: ActionParam.PrimitiveType<'boolean'>;

    readonly entityId: ActionParam.PrimitiveType<'string'>;

    readonly executionMode: ActionParam.PrimitiveType<'string'>;

    readonly governanceStatus: ActionParam.PrimitiveType<'string'>;

    readonly isApproved: ActionParam.PrimitiveType<'boolean'>;

    readonly revisionCount: ActionParam.PrimitiveType<'integer'>;

    readonly sourcePageCid: ActionParam.PrimitiveType<'string'>;

    readonly updatedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly validationDigest: ActionParam.PrimitiveType<'string'>;
  }

  // Represents a fqn of the action
  export interface Signatures {
    /**
     * Increments the revisionCount on a storyboard EDN record after human reworking of an AI-generated page.
     */
    applyAction<OP extends ApplyActionOptions>(
      args: reviseStoryboard.Params,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;

    batchApplyAction<OP extends ApplyBatchActionOptions>(
      args: ReadonlyArray<reviseStoryboard.Params>,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;
  }
}

/**
 * Increments the revisionCount on a storyboard EDN record after human reworking of an AI-generated page.
 *
 * **Note on null values:** _For optional parameters, explicitly providing a null value instead of undefined
 * can change the behavior of the applied action. If prefills are configured, null prevents them
 * from being applied. If a parameter modifies an object's property, null will clear the data from
 * the object, whereas undefined would not modify that property._
 * @param {ActionParam.PrimitiveType<"timestamp">} createdAt
 * @param {ActionParam.PrimitiveType<"boolean">} egressPermitted
 * @param {ActionParam.PrimitiveType<"string">} entityId
 * @param {ActionParam.PrimitiveType<"string">} executionMode
 * @param {ActionParam.PrimitiveType<"string">} governanceStatus
 * @param {ActionParam.PrimitiveType<"boolean">} isApproved
 * @param {ActionParam.PrimitiveType<"integer">} revisionCount
 * @param {ActionParam.PrimitiveType<"string">} sourcePageCid
 * @param {ActionParam.PrimitiveType<"timestamp">} [updatedAt]
 * @param {ActionParam.PrimitiveType<"string">} validationDigest
 */
export interface reviseStoryboard extends ActionDefinition<reviseStoryboard.Signatures> {
  __DefinitionMetadata?: {
    apiName: 'reviseStoryboard';
    description: 'Increments the revisionCount on a storyboard EDN record after human reworking of an AI-generated page.';
    displayName: 'Revise Storyboard';
    modifiedEntities: {
      StoryboardEdn: {
        created: true;
        modified: false;
      };
    };
    parameters: reviseStoryboard.ParamsDefinition;
    rid: 'ri.action.revise-storyboard';
    status: 'ACTIVE';
    type: 'action';
    unsanitizedApiName: 'revise-storyboard';

    signatures: reviseStoryboard.Signatures;
  };
  apiName: 'reviseStoryboard';
  type: 'action';
  unsanitizedApiName: 'revise-storyboard';
  osdkMetadata: typeof $osdkMetadata;
}

export const reviseStoryboard: reviseStoryboard = {
  apiName: 'reviseStoryboard',
  type: 'action',
  unsanitizedApiName: 'revise-storyboard',
  osdkMetadata: $osdkMetadata,
};
