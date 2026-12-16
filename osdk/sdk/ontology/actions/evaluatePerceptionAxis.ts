import type {
  ActionDefinition,
  ActionMetadata,
  ActionParam,
  ActionReturnTypeForOptions,
  ApplyActionOptions,
  ApplyBatchActionOptions,
} from '@osdk/client';
import { $osdkMetadata } from '../../OntologyMetadata.js';

export namespace evaluatePerceptionAxis {
  // Represents the definition of the parameters for the action
  export type ParamsDefinition = {
    axisName: {
      displayName: 'AxisName';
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
    isDelegated: {
      displayName: 'IsDelegated';
      multiplicity: false;
      nullable: true;
      type: 'boolean';
    };
    lastEvaluatedTimestamp: {
      displayName: 'LastEvaluatedTimestamp';
      multiplicity: false;
      nullable: false;
      type: 'timestamp';
    };
    ontologyVerificationState: {
      displayName: 'OntologyVerificationState';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    repositoryAnchorId: {
      displayName: 'RepositoryAnchorId';
      multiplicity: false;
      nullable: true;
      type: 'string';
    };
    thresholdScore: {
      displayName: 'ThresholdScore';
      multiplicity: false;
      nullable: false;
      type: 'double';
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
   * Trigger a delegated QA evaluation of a perception axis against manga page content.
   */
  export interface Params {
    readonly axisName: ActionParam.PrimitiveType<'string'>;

    readonly canonicalTargetId?: ActionParam.PrimitiveType<'string'> | null;

    readonly createdAt: ActionParam.PrimitiveType<'timestamp'>;

    readonly egressPermitted: ActionParam.PrimitiveType<'boolean'>;

    readonly entityId: ActionParam.PrimitiveType<'string'>;

    readonly executionMode: ActionParam.PrimitiveType<'string'>;

    readonly governanceStatus: ActionParam.PrimitiveType<'string'>;

    readonly isDelegated?: ActionParam.PrimitiveType<'boolean'> | null;

    readonly lastEvaluatedTimestamp: ActionParam.PrimitiveType<'timestamp'>;

    readonly ontologyVerificationState?: ActionParam.PrimitiveType<'string'> | null;

    readonly repositoryAnchorId?: ActionParam.PrimitiveType<'string'> | null;

    readonly thresholdScore: ActionParam.PrimitiveType<'double'>;

    readonly updatedAt?: ActionParam.PrimitiveType<'timestamp'> | null;

    readonly validationDigest: ActionParam.PrimitiveType<'string'>;
  }

  // Represents a fqn of the action
  export interface Signatures {
    /**
     * Trigger a delegated QA evaluation of a perception axis against manga page content.
     */
    applyAction<OP extends ApplyActionOptions>(
      args: evaluatePerceptionAxis.Params,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;

    batchApplyAction<OP extends ApplyBatchActionOptions>(
      args: ReadonlyArray<evaluatePerceptionAxis.Params>,
      options?: OP,
    ): Promise<ActionReturnTypeForOptions<OP>>;
  }
}

/**
 * Trigger a delegated QA evaluation of a perception axis against manga page content.
 *
 * **Note on null values:** _For optional parameters, explicitly providing a null value instead of undefined
 * can change the behavior of the applied action. If prefills are configured, null prevents them
 * from being applied. If a parameter modifies an object's property, null will clear the data from
 * the object, whereas undefined would not modify that property._
 * @param {ActionParam.PrimitiveType<"string">} axisName
 * @param {ActionParam.PrimitiveType<"string">} [canonicalTargetId]
 * @param {ActionParam.PrimitiveType<"timestamp">} createdAt
 * @param {ActionParam.PrimitiveType<"boolean">} egressPermitted
 * @param {ActionParam.PrimitiveType<"string">} entityId
 * @param {ActionParam.PrimitiveType<"string">} executionMode
 * @param {ActionParam.PrimitiveType<"string">} governanceStatus
 * @param {ActionParam.PrimitiveType<"boolean">} [isDelegated]
 * @param {ActionParam.PrimitiveType<"timestamp">} lastEvaluatedTimestamp
 * @param {ActionParam.PrimitiveType<"string">} [ontologyVerificationState]
 * @param {ActionParam.PrimitiveType<"string">} [repositoryAnchorId]
 * @param {ActionParam.PrimitiveType<"double">} thresholdScore
 * @param {ActionParam.PrimitiveType<"timestamp">} [updatedAt]
 * @param {ActionParam.PrimitiveType<"string">} validationDigest
 */
export interface evaluatePerceptionAxis extends ActionDefinition<evaluatePerceptionAxis.Signatures> {
  __DefinitionMetadata?: {
    apiName: 'evaluatePerceptionAxis';
    description: 'Trigger a delegated QA evaluation of a perception axis against manga page content.';
    displayName: 'Evaluate Perception Axis';
    modifiedEntities: {
      PerceptionAxis: {
        created: true;
        modified: false;
      };
    };
    parameters: evaluatePerceptionAxis.ParamsDefinition;
    rid: 'ri.action.evaluate-perception-axis';
    status: 'ACTIVE';
    type: 'action';
    unsanitizedApiName: 'evaluate-perception-axis';

    signatures: evaluatePerceptionAxis.Signatures;
  };
  apiName: 'evaluatePerceptionAxis';
  type: 'action';
  unsanitizedApiName: 'evaluate-perception-axis';
  osdkMetadata: typeof $osdkMetadata;
}

export const evaluatePerceptionAxis: evaluatePerceptionAxis = {
  apiName: 'evaluatePerceptionAxis',
  type: 'action',
  unsanitizedApiName: 'evaluate-perception-axis',
  osdkMetadata: $osdkMetadata,
};
