<?php

declare(strict_types=1);

namespace App\Http\Controllers\Soap;

use App\Http\Controllers\Controller;
use App\Transport\Soap\AuthSoapHandler;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * SOAP skeleton endpoint (ADR-NX-007).
 * Accepts JSON body for portable tests; SoapServer when ext-soap is loaded + ?wsdl workflow later.
 */
final class AuthSoapController extends Controller
{
    public function __construct(
        private readonly AuthSoapHandler $handler,
    ) {}

    public function __invoke(Request $request): JsonResponse|Response
    {
        if ($request->query->has('wsdl')) {
            return response($this->minimalWsdl(), 200, [
                'Content-Type' => 'text/xml; charset=utf-8',
            ]);
        }

        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:8'],
            'device_name' => ['sometimes', 'string', 'max:120'],
        ]);

        $result = $this->handler->issueToken(
            email: $validated['email'],
            password: $validated['password'],
            deviceName: $validated['device_name'] ?? 'soap',
            ip: $request->ip() ?? '0.0.0.0',
        );

        $status = ($result['ok'] ?? false) ? 200 : match ($result['error'] ?? '') {
            'MEMBERSHIP_REQUIRED' => 403,
            default => 401,
        };

        return response()->json($result, $status);
    }

    private function minimalWsdl(): string
    {
        $location = url('/soap/auth');

        return <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<definitions name="NexusAuth"
  targetNamespace="urn:nexus:auth"
  xmlns="http://schemas.xmlsoap.org/wsdl/"
  xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/"
  xmlns:tns="urn:nexus:auth"
  xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <message name="IssueTokenRequest">
    <part name="email" type="xsd:string"/>
    <part name="password" type="xsd:string"/>
    <part name="deviceName" type="xsd:string"/>
  </message>
  <message name="IssueTokenResponse">
    <part name="token" type="xsd:string"/>
  </message>
  <portType name="AuthPortType">
    <operation name="issueToken">
      <input message="tns:IssueTokenRequest"/>
      <output message="tns:IssueTokenResponse"/>
    </operation>
  </portType>
  <binding name="AuthBinding" type="tns:AuthPortType">
    <soap:binding style="rpc" transport="http://schemas.xmlsoap.org/soap/http"/>
    <operation name="issueToken">
      <soap:operation soapAction="urn:nexus:auth#issueToken"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>
  </binding>
  <service name="NexusAuthService">
    <port name="AuthPort" binding="tns:AuthBinding">
      <soap:address location="{$location}"/>
    </port>
  </service>
</definitions>
XML;
    }
}
