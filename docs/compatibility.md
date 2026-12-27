# Compatibility rules

ContractGraph compares the original contract to the updated contract. Each result includes the API path and method, a JSON Pointer, old and new values, a rule identifier, severity and an explanation. Results are ordered by pointer and field.

## Classification

| Change | Classification | Rule |
| --- | --- | --- |
| Add or remove a path or operation | Non-breaking / breaking | `surface.add`, `surface.remove` |
| Add optional or required request parameter | Non-breaking / breaking | `parameter.optional.add`, `parameter.required.add` |
| Remove request parameter | Breaking | `parameter.remove` |
| Add optional or required request body | Non-breaking / breaking | `body.optional.add`, `body.required.add` |
| Remove request body | Review required | `body.remove` |
| Add optional or required request property | Non-breaking / breaking | `request.property.optional.add`, `request.property.required.add` |
| Remove request property | Review required | `request.property.remove` |
| Add optional response property | Non-breaking | `response.property.optional.add` |
| Add required response property | Review required | `response.property.required.add` |
| Remove response property | Breaking | `response.property.remove` |
| Remove or add response status | Breaking / review required | `response.remove`, `response.add` |
| Narrow request types or enums | Breaking | `request.type.narrow`, `request.enum.narrow` |
| Widen request types or enums | Non-breaking | `request.type.widen`, `request.enum.widen` |
| Widen response types or enums | Breaking | `response.type.widen`, `response.enum.widen` |
| Narrow response type | Non-breaking | `response.type.narrow` |
| Narrow response enum | Review required | `response.enum.narrow` |
| Change other constraints or schema structure | Review required | `schema.constraint`, `schema.structure` |
| Change a composed or unsupported schema | Review required | `schema.complex` |
| Add or remove request media type | Non-breaking / breaking | `request.media.add`, `request.media.remove` |
| Add or remove response media type | Review required / breaking | `response.media.add`, `response.media.remove` |

Request widening permits more inputs. Response widening can introduce values a consumer did not previously handle. Response enum narrowing may affect business behavior even when the remaining values fit the previous type, so it requires review.

Required property and nullability changes are also classified by direction. Type or enum constraints that appear or disappear without an explicit previous or new set require review. A replacement with incompatible values can be breaking. Documentation fields are excluded from comparison.

## Scope

The engine compares paths, methods, parameters, request bodies, response status and media schemas, properties, required flags, types, enums, array items, nullability and common constraints. Local JSON Pointer references are expanded with a recursion boundary. Changes to schema composition and constraints generally require review.

The engine does not prove JSON Schema equivalence. It does not model authentication requirements, callbacks, webhooks, response headers, or every JSON Schema keyword. Composed schemas, recursive boundaries and unsupported schema keywords produce review notes. Changes within those structures require review. Reimport contracts from before review notes were introduced for current classifications.

Locations refer to the normalized contract. Parameters are keyed by location and name, and references are expanded at their use sites. These locations may differ from pointers into the original file.

OpenAPI 3.1 Schema Objects are checked against the JSON Schema 2020-12 meta schema. The OpenAPI 3.0 `nullable` keyword is translated to a null type only for 3.0 documents. Parameter serialization changes and changes to constraints outside the directional rules require review.

## Storage and reproducibility

The browser stores version metadata and the normalized contract in IndexedDB. The SHA-256 hash identifies the UTF-8 encoding of the imported text. Original file formatting and fields outside the normalized contract are not retained. Saved comparisons contain their evidence and rule identifiers. Reimport the original file if a later version of the engine needs additional fields.
