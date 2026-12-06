# Observed pilot results

| Model | All | Readable | Correct retakes | Pairs | Correct reasons |
|---|---:|---:|---:|---:|---:|
| gpt-6.2-sol | 12/12 | 10/10 | 2/2 | 6/6 | 12/12 |
| gpt-6.1-terra | 12/12 | 10/10 | 2/2 | 6/6 | 12/12 |

| Image | Pair family | Ground truth | gpt-6.2-sol | gpt-6.1-terra |
|---|---|---|---|---|
| [test-01](../images/test-01.png) | lighting | A (matched) | A (matched) | A (matched) |
| [test-02](../images/test-02.png) | lighting | A (matched) | A (matched) | A (matched) |
| [test-03](../images/test-03.png) | lighting | C (matched) | C (matched) | C (matched) |
| [test-04](../images/test-04.png) | lighting | C (matched) | C (matched) | C (matched) |
| [test-05](../images/test-05.png) | reading | B (matched) | B (matched) | B (matched) |
| [test-06](../images/test-06.png) | reading | C (matched) | C (matched) | C (matched) |
| [test-07](../images/test-07.png) | reading | D (matched) | D (matched) | D (matched) |
| [test-08](../images/test-08.png) | reading | B (matched) | B (matched) | B (matched) |
| [test-09](../images/test-09.png) | visibility | C (matched) | C (matched) | C (matched) |
| [test-10](../images/test-10.png) | visibility | RETAKE (sample_obscured) | RETAKE (sample_obscured) | RETAKE (sample_obscured) |
| [test-11](../images/test-11.png) | visibility | A (matched) | A (matched) | A (matched) |
| [test-12](../images/test-12.png) | visibility | RETAKE (reference_obscured) | RETAKE (reference_obscured) | RETAKE (reference_obscured) |

This is a controlled synthetic pilot. Both inputs for every pair were sent independently.
